import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { subscribeCharacter, getParty } from '../lib/db'
import type { Character, Party } from '../types'
import { characterSystem, SYSTEMS } from '../types'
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

// Standalone character sheet — same tabs as the in-party sheet (PlayerView), but with
// no party/session context. Used for library characters that aren't attached to a party yet.
export default function CharacterView() {
  const { characterId } = useParams<{ characterId: string }>()
  const { user, loading, isAnonymous } = useAuth()
  const navigate = useNavigate()

  const [character, setCharacter] = useState<Character | null | undefined>(undefined)
  const [party, setParty] = useState<Party | null>(null)
  const [tab, setTab] = useState<'core' | 'combat' | 'attacks' | 'spells' | 'features' | 'talents' | 'goals' | 'inventory' | 'notes'>('core')

  useEffect(() => {
    if (!loading && isAnonymous) navigate('/', { replace: true })
  }, [isAnonymous, loading])

  useEffect(() => {
    if (!characterId) return
    return subscribeCharacter(characterId, setCharacter)
  }, [characterId])

  useEffect(() => {
    if (character?.partyId) getParty(character.partyId).then(setParty)
    else setParty(null)
  }, [character?.partyId])

  if (loading || character === undefined) return <Loader />
  if (!user || isAnonymous) return <Loader />

  if (!character || character.userId !== user.uid) {
    return (
      <div className="min-h-screen bg-obsidian-950 flex items-center justify-center px-4">
        <div className="card p-8 text-center max-w-sm">
          <p className="font-display text-xl text-crimson-400 mb-2">Character Not Found</p>
          <p className="text-ash-400 text-sm mb-4">It may have been deleted, or belongs to someone else.</p>
          <button className="btn-primary" onClick={() => navigate('/characters')}>My Characters</button>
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
      <header className="sticky top-0 z-10 bg-obsidian-900/95 backdrop-blur border-b border-obsidian-700 px-4 py-2">
        <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-between gap-y-2">
          <div className="flex items-center gap-3 min-w-0">
            <a href="/characters" className="text-ash-400 hover:text-ash-300 text-sm transition-colors" aria-label="My Characters" title="My Characters">←</a>
            <div className="min-w-0">
              <p className="font-display text-xs text-ash-400 tracking-widest truncate">
                {SYSTEMS[system].name} · Library
              </p>
              <p className="font-display text-sm text-ash-200 truncate">{character.name || 'New Character'}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-ash-400 text-xs font-display">
              {system === 'cosmere'
                ? `${labels.level} ${character.level} ${character.cosmere?.path || 'Radiant'}`
                : `${labels.level} ${character.level} ${character.class || 'Adventurer'}`}
            </span>
            <AccountMenu />
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-5 space-y-5">
        {/* Party attachment banner */}
        {party ? (
          <div className="card-inner p-3 flex items-center justify-between gap-3">
            <p className="text-ash-400 text-sm">
              Currently played in <span className="text-ash-200 font-display">{party.name}</span>
            </p>
            <a href={`/party/${party.code}/player/${character.userId}`} className="btn-ghost text-xs flex-shrink-0">
              Open in Party →
            </a>
          </div>
        ) : (
          <div className="card-inner p-3">
            <p className="text-ash-400 text-sm">
              Not attached to a party. Join a party and pick this character from your library to play it there.
            </p>
          </div>
        )}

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
      </main>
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
