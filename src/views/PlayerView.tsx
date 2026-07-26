import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { PartyProvider, useParty } from '../hooks/useParty'
import {
  getPartyByCode, subscribeMyCharacter, subscribeMyCharacters, createCharacter,
  attachCharacterToParty, getParty, getOrCreateSession, updateCharacter,
} from '../lib/db'
import type { Character, Party } from '../types'
import { blankCharacter, partySystem, characterSystem, SYSTEMS, abilityModifier, blankCosmereData } from '../types'
import { useLiveSyncField } from '../hooks/useLiveSyncField'
import CharacterHeader from '../components/player/CharacterHeader'
import HpAdjuster from '../components/player/HpAdjuster'
import DeathSaves from '../components/player/DeathSaves'
import CoreStatsTab from '../components/player/CoreStatsTab'
import CombatTab from '../components/player/CombatTab'
import SpellsTab from '../components/player/SpellsTab'
import AttacksTab from '../components/player/AttacksTab'
import FeaturesTab from '../components/player/FeaturesTab'
import InventoryTab from '../components/player/InventoryTab'
import AccountMenu from '../components/shared/AccountMenu'
import NotesTab from '../components/player/NotesTab'
import CosmereHeader from '../components/player/cosmere/CosmereHeader'
import CosmereStatsTab from '../components/player/cosmere/CosmereStatsTab'
import CosmereCombatTab from '../components/player/cosmere/CosmereCombatTab'
import CosmereAttacksTab from '../components/player/cosmere/CosmereAttacksTab'
import TalentsTab from '../components/player/cosmere/TalentsTab'
import GoalsTab from '../components/player/cosmere/GoalsTab'
import CosmereInventoryTab from '../components/player/cosmere/InventoryTab'

export default function PlayerView() {
  const { code, userId: userIdParam } = useParams<{ code: string; userId: string }>()
  const { user, loading, isAnonymous } = useAuth()
  const [party, setParty] = useState<Party | null>(null)
  const [fetching, setFetching] = useState(true)
  const navigate = useNavigate()

  useEffect(() => {
    if (!loading && isAnonymous) navigate('/', { replace: true })
  }, [isAnonymous, loading])

  useEffect(() => {
    if (!code) return
    getPartyByCode(code).then(p => {
      setParty(p)
      setFetching(false)
    })
  }, [code])

  useEffect(() => {
    if (party) getOrCreateSession(party.id)
  }, [party])

  if (loading || fetching) return <Loader />
  if (!party || !user) return (
    <div className="min-h-screen bg-obsidian-950 flex items-center justify-center">
      <p className="text-ash-400">Party not found.</p>
    </div>
  )

  // If no userId in URL, redirect to stable bookmarkable URL with uid embedded
  if (!userIdParam) {
    navigate(`/party/${code}/player/${user.uid}`, { replace: true })
    return <Loader />
  }

  return (
    <PartyProvider partyId={party.id}>
      <PlayerSheet party={party} userId={userIdParam} />
    </PartyProvider>
  )
}

function PlayerSheet({ party, userId }: { party: Party; userId: string }) {
  const [character, setCharacter] = useState<Character | null | undefined>(undefined)
  const [creating, setCreating] = useState(false)
  const [tab, setTab] = useState<'core' | 'combat' | 'attacks' | 'spells' | 'features' | 'talents' | 'goals' | 'inventory' | 'notes'>('core')

  useEffect(() => {
    const unsub = subscribeMyCharacter(party.id, userId, setCharacter)
    return unsub
  }, [party.id, userId])

  async function handleCreate() {
    setCreating(true)
    await createCharacter(blankCharacter(userId, party.id, partySystem(party)))
    setCreating(false)
  }

  // Auto-calculated fields, live-synced from their source stats until manually overridden
  // (see useLiveSyncField). Centralized here — rather than in each tab component — because
  // PlayerSheet is always mounted for the owning player regardless of the active tab, and
  // is never rendered readonly (the DM's sheet modal renders the tab components directly).
  // Hooks must run unconditionally every render (rules-of-hooks), so this sits above the
  // loading/no-character early returns below, guarded by `hasCharacter` instead.
  const system = characterSystem(character)
  const hasCharacter = character != null
  const dexMod = character ? abilityModifier(character.abilityScores.dex) : 0
  const wisMod = character ? abilityModifier(character.abilityScores.wis) : 0
  const passivePerception = character ? 10 + wisMod + (character.skillProficiencies.perception ? character.proficiencyBonus : 0) : 0
  const spellAbility = character?.spellcastingAbility
  const spellMod = character && spellAbility ? abilityModifier(character.abilityScores[spellAbility]) : 0
  const spellSaveDC = character ? 8 + character.proficiencyBonus + spellMod : 0
  const spellAttackBonus = character ? character.proficiencyBonus + spellMod : 0

  useLiveSyncField(dexMod, character?.initiative ?? 0, v => updateCharacter(character!.id, { initiative: v }), hasCharacter && system === 'dnd5e')
  useLiveSyncField(passivePerception, character?.passivePerception ?? 0, v => updateCharacter(character!.id, { passivePerception: v }), hasCharacter && system === 'dnd5e')
  useLiveSyncField(spellSaveDC, character?.spellSaveDC ?? 0, v => updateCharacter(character!.id, { spellSaveDC: v }), hasCharacter && system === 'dnd5e' && !!spellAbility)
  useLiveSyncField(spellAttackBonus, character?.spellAttackBonus ?? 0, v => updateCharacter(character!.id, { spellAttackBonus: v }), hasCharacter && system === 'dnd5e' && !!spellAbility)

  const cosmereData = { ...blankCosmereData(), ...character?.cosmere }
  const physicalDefense = 10 + cosmereData.attributes.strength + cosmereData.attributes.speed
  const cognitiveDefense = 10 + cosmereData.attributes.intellect + cosmereData.attributes.willpower
  const spiritualDefense = 10 + cosmereData.attributes.awareness + cosmereData.attributes.presence

  useLiveSyncField(physicalDefense, character?.ac ?? 0, v => updateCharacter(character!.id, { ac: v }), hasCharacter && system === 'cosmere')
  useLiveSyncField(cognitiveDefense, cosmereData.cognitiveDefense, v => updateCharacter(character!.id, { cosmere: { ...cosmereData, cognitiveDefense: v } }), hasCharacter && system === 'cosmere')
  useLiveSyncField(spiritualDefense, cosmereData.spiritualDefense, v => updateCharacter(character!.id, { cosmere: { ...cosmereData, spiritualDefense: v } }), hasCharacter && system === 'cosmere')

  if (character === undefined) return <Loader />

  if (!character) {
    return <CharacterPicker party={party} userId={userId} creating={creating} onCreate={handleCreate} />
  }

  const labels = SYSTEMS[system].labels

  const tabs = (system === 'cosmere'
    ? [
        { key: 'core', label: 'Stats' },
        { key: 'combat', label: 'Combat' },
        { key: 'attacks', label: 'Attacks' },
        { key: 'talents', label: 'Talents' },
        { key: 'goals', label: 'Goals' },
        { key: 'inventory', label: 'Inventory' },
        { key: 'notes', label: 'Notes' },
      ]
    : [
        { key: 'core', label: 'Stats' },
        { key: 'combat', label: 'Combat' },
        { key: 'attacks', label: 'Attacks' },
        { key: 'spells', label: 'Spells' },
        { key: 'features', label: 'Features' },
        { key: 'inventory', label: 'Inventory' },
        { key: 'notes', label: 'Notes' },
      ]) as { key: typeof tab; label: string }[]

  return (
    <div className="min-h-screen bg-obsidian-950">
      {/* Top bar */}
      <header className="sticky top-0 z-10 bg-obsidian-900/95 backdrop-blur border-b border-obsidian-700 px-4 py-2">
        <div className="max-w-3xl mx-auto flex gap-3 items-center justify-between gap-y-2">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="min-w-0">
              <p className="font-display text-xs text-ash-400 tracking-widest truncate">{party.name}</p>
              <p className="font-display text-sm text-ash-200 truncate">{character.name || 'New Character'}</p>
            </div>
            <span className="text-ash-400 text-xs font-display">
              {system === 'cosmere'
                ? `${labels.level} ${character.level} ${character.cosmere?.path || 'Radiant'}`
                : `${labels.level} ${character.level} ${character.class || 'Adventurer'}`}
            </span>
          </div>
          
          <nav aria-label="Character" className="flex items-center gap-2">
            <a href={`/party/${party.code}/general`} target="_blank" rel="noreferrer" className="btn-ghost text-xs whitespace-nowrap">
              General View ↗
            </a>
            <AccountMenu />
          </nav>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-5 space-y-5">
        {/* Character identity */}
        {system === 'cosmere'
          ? <CosmereHeader character={character} />
          : <CharacterHeader character={character} />}

        {/* HP + Death Saves (death saves are D&D-only) */}
        <div className={`grid grid-cols-1 gap-4 ${system !== 'cosmere' && character.hp.current <= 0 ? 'md:grid-cols-2' : ''}`}>
          <HpAdjuster character={character} />
          {system !== 'cosmere' && <DeathSaves character={character} />}
        </div>

        {/* Tabs */}
        <div className="card">
          <div className="flex border-b border-obsidian-700 overflow-x-auto">
            {tabs.map(t => (
              <button
                key={t.key}
                className={`tab whitespace-nowrap ${tab === t.key ? 'tab-active' : ''}`}
                onClick={() => setTab(t.key)}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="p-4">
            {system === 'cosmere' ? (
              <>
                {tab === 'core'      && <CosmereStatsTab character={character} />}
                {tab === 'combat'    && <CosmereCombatTab character={character} />}
                {tab === 'attacks'   && <CosmereAttacksTab character={character} />}
                {tab === 'talents'   && <TalentsTab character={character} />}
                {tab === 'goals'     && <GoalsTab character={character} />}
                {tab === 'inventory' && <CosmereInventoryTab character={character} />}
                {tab === 'notes'     && <NotesTab character={character} />}
              </>
            ) : (
              <>
                {tab === 'core'      && <CoreStatsTab character={character} />}
                {tab === 'combat'    && <CombatTab character={character} />}
                {tab === 'attacks'   && <AttacksTab character={character} />}
                {tab === 'spells'    && <SpellsTab character={character} />}
                {tab === 'features'  && <FeaturesTab character={character} />}
                {tab === 'inventory' && <InventoryTab character={character} />}
                {tab === 'notes'     && <NotesTab character={character} />}
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}

// Shown when this user has no character in this party yet — offers a blank one
// for the party's system, or reuses a compatible character from their library.
function CharacterPicker({ party, userId, creating, onCreate }: {
  party: Party; userId: string; creating: boolean; onCreate: () => void
}) {
  const system = partySystem(party)
  const [library, setLibrary] = useState<Character[] | undefined>(undefined)
  const [partyNames, setPartyNames] = useState<Record<string, string>>({})
  const [attachingId, setAttachingId] = useState<string | null>(null)

  useEffect(() => {
    const unsub = subscribeMyCharacters(userId, setLibrary)
    return unsub
  }, [userId])

  const candidates = (library ?? []).filter(c => characterSystem(c) === system && c.partyId !== party.id)

  useEffect(() => {
    const missing = Array.from(new Set(
      candidates.filter(c => c.partyId && !(c.partyId in partyNames)).map(c => c.partyId as string)
    ))
    if (missing.length === 0) return
    let cancelled = false
    Promise.all(missing.map(id => getParty(id))).then(results => {
      if (cancelled) return
      setPartyNames(prev => {
        const next = { ...prev }
        results.forEach((p, i) => { next[missing[i]] = p ? `${p.name} (${p.code})` : 'another party' })
        return next
      })
    })
    return () => { cancelled = true }
  }, [library])

  async function handleAttach(c: Character) {
    if (c.partyId) {
      const ok = window.confirm(
        `"${c.name || 'This character'}" is currently in ${partyNames[c.partyId] ?? 'another party'}. Move it to ${party.name} instead?`
      )
      if (!ok) return
    }
    setAttachingId(c.id)
    await attachCharacterToParty(c.id, party.id)
    setAttachingId(null)
  }

  return (
    <div className="min-h-screen bg-obsidian-950 flex items-center justify-center px-4 py-10">
      <div className="card p-8 max-w-md w-full animate-fade-in space-y-5">
        <div className="text-center">
          <div className="text-4xl mb-4">⚔️</div>
          <h2 className="font-display text-xl text-ash-100 mb-1">Join as a Character</h2>
          <p className="text-ash-400 text-sm">
            Create a new {SYSTEMS[system].name} character, or bring in one from your library.
          </p>
        </div>

        <button className="btn-primary w-full" onClick={onCreate} disabled={creating}>
          {creating ? 'Creating…' : '+ Create New Character'}
        </button>

        {library === undefined ? (
          <div className="flex justify-center py-4">
            <div className="w-5 h-5 border-2 border-ember-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : candidates.length > 0 && (
          <div>
            <div className="flex items-center gap-3 my-1">
              <div className="flex-1 border-t border-obsidian-700" />
              <span className="text-ash-400 text-xs whitespace-nowrap">or use an existing character</span>
              <div className="flex-1 border-t border-obsidian-700" />
            </div>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {candidates.map(c => (
                <button
                  key={c.id}
                  className="w-full card-inner p-3 text-left hover:bg-obsidian-700/50 transition-colors disabled:opacity-50"
                  onClick={() => handleAttach(c)}
                  disabled={attachingId !== null}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-display text-sm text-ash-200 truncate">{c.name || 'Unnamed'}</p>
                      <p className="text-ash-400 text-xs mt-0.5">
                        {c.partyId ? `Currently in ${partyNames[c.partyId] ?? '…'}` : 'Unassigned'}
                      </p>
                    </div>
                    <span className="text-ash-400 text-xs flex-shrink-0">
                      {attachingId === c.id ? 'Joining…' : '→'}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        <p className="text-center text-ash-400 text-xs">
          <a href="/characters" className="hover:text-ash-400 transition-colors">Manage all your characters →</a>
        </p>
      </div>
    </div>
  )
}

function Loader() {
  return (
    <div className="min-h-screen bg-obsidian-950 flex items-center justify-center">
      <div className="text-center">
        <div className="w-8 h-8 border-2 border-ember-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-ash-400 font-display text-sm tracking-wider">Loading character…</p>
      </div>
    </div>
  )
}
