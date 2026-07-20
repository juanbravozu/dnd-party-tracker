import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { PartyProvider, useParty } from '../hooks/useParty'
import { getPartyByCode, subscribeMyCharacter, createCharacter, getOrCreateSession } from '../lib/db'
import type { Character, Party } from '../types'
import { blankCharacter, partySystem, characterSystem, SYSTEMS } from '../types'
import CharacterHeader from '../components/player/CharacterHeader'
import HpAdjuster from '../components/player/HpAdjuster'
import DeathSaves from '../components/player/DeathSaves'
import CoreStatsTab from '../components/player/CoreStatsTab'
import CombatTab from '../components/player/CombatTab'
import SpellsTab from '../components/player/SpellsTab'
import AttacksTab from '../components/player/AttacksTab'
import FeaturesTab from '../components/player/FeaturesTab'
import AccountMenu from '../components/shared/AccountMenu'
import NotesTab from '../components/player/NotesTab'
import CosmereHeader from '../components/player/cosmere/CosmereHeader'
import CosmereStatsTab from '../components/player/cosmere/CosmereStatsTab'
import CosmereCombatTab from '../components/player/cosmere/CosmereCombatTab'
import CosmereAttacksTab from '../components/player/cosmere/CosmereAttacksTab'
import TalentsTab from '../components/player/cosmere/TalentsTab'
import GoalsTab from '../components/player/cosmere/GoalsTab'
import InventoryTab from '../components/player/cosmere/InventoryTab'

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

  if (character === undefined) return <Loader />

  if (!character) {
    return (
      <div className="min-h-screen bg-obsidian-950 flex items-center justify-center px-4">
        <div className="card p-8 text-center max-w-sm w-full animate-fade-in">
          <div className="text-4xl mb-4">⚔️</div>
          <h2 className="font-display text-xl text-ash-100 mb-2">No Character Yet</h2>
          <p className="text-ash-400 text-sm mb-6">Create your character sheet to join the adventure.</p>
          <button className="btn-primary w-full" onClick={handleCreate} disabled={creating}>
            {creating ? 'Creating…' : 'Create Character'}
          </button>
        </div>
      </div>
    )
  }

  const system = characterSystem(character)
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
        { key: 'notes', label: 'Notes' },
      ]) as { key: typeof tab; label: string }[]

  return (
    <div className="min-h-screen bg-obsidian-950">
      {/* Top bar */}
      <div className="sticky top-0 z-10 bg-obsidian-900/95 backdrop-blur border-b border-obsidian-700 px-4 py-2">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <div>
            <p className="font-display text-xs text-ash-500 tracking-widest">{party.name}</p>
            <p className="font-display text-sm text-ash-200">{character.name || 'New Character'}</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-ash-500 text-xs font-display">
              {system === 'cosmere'
                ? `${labels.level} ${character.level} ${character.cosmere?.path || 'Radiant'}`
                : `${labels.level} ${character.level} ${character.class || 'Adventurer'}`}
            </span>
            <a href={`/party/${party.code}/general`} target="_blank" rel="noreferrer" className="btn-ghost text-xs">
              General View ↗
            </a>
            <AccountMenu />
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 py-5 space-y-5">
        {/* Character identity */}
        {system === 'cosmere'
          ? <CosmereHeader character={character} />
          : <CharacterHeader character={character} />}

        {/* HP + Death Saves (death saves are D&D-only) */}
        <div className={`grid grid-cols-1 gap-4 ${system === 'cosmere' ? '' : 'md:grid-cols-2'}`}>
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
                {tab === 'inventory' && <InventoryTab character={character} />}
                {tab === 'notes'     && <NotesTab character={character} />}
              </>
            ) : (
              <>
                {tab === 'core'     && <CoreStatsTab character={character} />}
                {tab === 'combat'   && <CombatTab character={character} />}
                {tab === 'attacks'  && <AttacksTab character={character} />}
                {tab === 'spells'   && <SpellsTab character={character} />}
                {tab === 'features' && <FeaturesTab character={character} />}
                {tab === 'notes'    && <NotesTab character={character} />}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function Loader() {
  return (
    <div className="min-h-screen bg-obsidian-950 flex items-center justify-center">
      <div className="text-center">
        <div className="w-8 h-8 border-2 border-ember-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-ash-500 font-display text-sm tracking-wider">Loading character…</p>
      </div>
    </div>
  )
}
