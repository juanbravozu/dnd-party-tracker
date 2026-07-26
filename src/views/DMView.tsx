import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'
import { PartyProvider, useParty } from '../hooks/useParty'
import { getPartyByCode, getOrCreateSession, updateSession, subscribeEncounters, subscribeCustomConditions, subscribeConditionRules } from '../lib/db'
import type { Character, Party, Encounter, CustomCondition, ConditionRule } from '../types'
import { characterSystem } from '../types'
import { mergeConditionLibrary } from '../lib/conditions'
import PartyOverview from '../components/dm/PartyOverview'
import InitiativeTracker from '../components/dm/InitiativeTracker'
import EncounterManager from '../components/dm/EncounterManager'
import ConditionManager from '../components/dm/ConditionManager'
import CharacterHeader from '../components/player/CharacterHeader'
import CoreStatsTab from '../components/player/CoreStatsTab'
import CombatTab from '../components/player/CombatTab'
import SpellsTab from '../components/player/SpellsTab'
import AttacksTab from '../components/player/AttacksTab'
import FeaturesTab from '../components/player/FeaturesTab'
import InventoryTab from '../components/player/InventoryTab'
import NotesTab from '../components/player/NotesTab'
import CosmereHeader from '../components/player/cosmere/CosmereHeader'
import CosmereStatsTab from '../components/player/cosmere/CosmereStatsTab'
import CosmereCombatTab from '../components/player/cosmere/CosmereCombatTab'
import CosmereAttacksTab from '../components/player/cosmere/CosmereAttacksTab'
import TalentsTab from '../components/player/cosmere/TalentsTab'
import GoalsTab from '../components/player/cosmere/GoalsTab'
import CosmereInventoryTab from '../components/player/cosmere/InventoryTab'
import AccountMenu from '../components/shared/AccountMenu'
import NotesList from '../components/notes/NotesList'

export default function DMView() {
  const { code } = useParams<{ code: string }>()
  const { user, loading, isAnonymous } = useAuth()
  const [party, setParty] = useState<Party | null>(null)
  const [fetching, setFetching] = useState(true)
  const navigate = useNavigate()

  useEffect(() => {
    if (!loading && isAnonymous) navigate('/', { replace: true })
  }, [isAnonymous, loading])

  useEffect(() => {
    if (!code) return
    getPartyByCode(code).then(p => { setParty(p); setFetching(false) })
  }, [code])

  useEffect(() => {
    if (party) getOrCreateSession(party.id)
  }, [party])

  if (loading || fetching) return <Loader />
  if (!party || !user) return <div className="min-h-screen bg-obsidian-950 flex items-center justify-center"><p className="text-ash-400">Party not found.</p></div>

  return (
    <PartyProvider partyId={party.id}>
      <DMDashboard party={party} userId={user.uid} />
    </PartyProvider>
  )
}

function DMDashboard({ party, userId }: { party: Party; userId: string }) {
  const { session, characters, partyId } = useParty()
  const { showToast } = useToast()
  const [encounters, setEncounters] = useState<Encounter[]>([])
  const [customConditions, setCustomConditions] = useState<CustomCondition[]>([])
  const [conditionRules, setConditionRules] = useState<ConditionRule[]>([])
  const [panel, setPanel] = useState<'overview' | 'initiative' | 'encounters' | 'conditions' | 'notes'>('overview')
  const [sheetChar, setSheetChar] = useState<Character | null>(null)
  const [sheetTab, setSheetTab] = useState<'core' | 'combat' | 'attacks' | 'spells' | 'features' | 'talents' | 'goals' | 'inventory' | 'notes'>('core')
  const [dmMessage, setDmMessage] = useState(session?.dmMessage ?? '')
  const [messageVisible, setMessageVisible] = useState(session?.dmMessageVisible ?? false)

  useEffect(() => {
    const unsub = subscribeEncounters(partyId, setEncounters)
    return unsub
  }, [partyId])

  useEffect(() => {
    const unsubs = [
      subscribeCustomConditions(partyId, setCustomConditions),
      subscribeConditionRules(partyId, setConditionRules),
    ]
    return () => unsubs.forEach(u => u())
  }, [partyId])

  const conditionLibrary = mergeConditionLibrary(customConditions)

  // Keep initiative tracker HP in sync with player character sheets.
  // session is included in deps so the closure always reads the latest initiative array,
  // preventing creature HP from being overwritten with stale data when characters update.
  // The `changed` guard prevents infinite loops (write → session update → effect → no change → done).
  useEffect(() => {
    if (!session || !session.initiative.length || !characters.length) return
    const updated = session.initiative.map(entry => {
      if (entry.type !== 'player' || !entry.characterId) return entry
      const char = characters.find(c => c.id === entry.characterId)
      if (!char) return entry
      if (char.hp.current === entry.hp.current && char.hp.max === entry.hp.max) return entry
      return { ...entry, hp: { current: char.hp.current, max: char.hp.max } }
    })
    const changed = updated.some((e, i) => e !== session.initiative[i])
    if (changed) updateSession(partyId, { initiative: updated })
  }, [characters, session, partyId])

  useEffect(() => {
    if (session) {
      setDmMessage(session.dmMessage)
      setMessageVisible(session.dmMessageVisible)
    }
  }, [session?.dmMessage, session?.dmMessageVisible])

  function copyPartyCode() {
    navigator.clipboard.writeText(party.code)
    showToast({ duration: 'short', message: 'Party code copied to clipboard!', variant: 'success' })
  }

  async function toggleCombat() {
    if (!session) return
    await updateSession(partyId, { combatMode: !session.combatMode })
  }

  async function broadcastMessage() {
    await updateSession(partyId, { dmMessage, dmMessageVisible: true })
    setMessageVisible(true)
  }

  async function clearMessage() {
    await updateSession(partyId, { dmMessage: '', dmMessageVisible: false })
    setDmMessage('')
    setMessageVisible(false)
  }

  const tabs = [
    { key: 'overview', label: 'Party' },
    { key: 'initiative', label: 'Initiative' },
    { key: 'encounters', label: 'Encounters' },
    { key: 'conditions', label: 'Conditions' },
    { key: 'notes', label: 'My Notes' },
  ] as const

  // Tab set for the character-sheet modal, chosen by the viewed character's system.
  type SheetTabKey = 'core' | 'combat' | 'attacks' | 'spells' | 'features' | 'talents' | 'goals' | 'inventory' | 'notes'
  function sheetTabsFor(c: Character): { key: SheetTabKey; label: string }[] {
    return characterSystem(c) === 'cosmere'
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
        ]
  }

  return (
    <div className="min-h-screen bg-obsidian-950">
      {/* Top bar */}
      <header className="sticky top-0 z-20 bg-obsidian-900/95 backdrop-blur border-b border-obsidian-700 px-4 py-2">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-y-2">
          <div className="min-w-0">
            <p className="font-display text-xs text-ember-400 tracking-widest">DUNGEON MASTER</p>
            <p className="font-display text-sm text-ash-200 truncate">{party.name}</p>
          </div>
          <nav aria-label="DM tools" className="flex items-center gap-3">
            <button
              onClick={toggleCombat}
              className={`px-3 py-1.5 rounded text-xs font-display tracking-wider transition-all ${
                session?.combatMode
                  ? 'bg-crimson-600 text-white ember-glow'
                  : 'border border-obsidian-600 text-ash-400 hover:border-ash-500'
              }`}
            >
              {session?.combatMode ? '⚔ Combat Mode ON' : '⚔ Combat Mode'}
            </button>
            <a href={`/party/${party.code}/map`} className="btn-ghost text-xs">🗺 Map</a>
            <a href={`/party/${party.code}/general`} target="_blank" rel="noreferrer" className="btn-ghost text-xs">
              General View ↗
            </a>
            <span 
              onClick={copyPartyCode}
              className="font-mono text-xs text-ash-400 bg-obsidian-800 px-2 py-1 rounded cursor-pointer hover:bg-obsidian-700 transition-colors"
            >
              {party.code}
            </span>
            <AccountMenu />
          </nav>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-5 space-y-5">
        {/* DM Message broadcaster */}
        <div className="card p-4">
          <p className="section-title">DM Message → General View</p>
          <div className="flex gap-2">
            <input
              className="input flex-1"
              placeholder="Announce something to all players…"
              value={dmMessage}
              onChange={e => setDmMessage(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && broadcastMessage()}
            />
            <button className="btn-primary flex-shrink-0" onClick={broadcastMessage} disabled={!dmMessage.trim()}>
              Broadcast
            </button>
            {messageVisible && (
              <button className="btn-ghost flex-shrink-0 text-xs" onClick={clearMessage}>Clear</button>
            )}
          </div>
          {messageVisible && (
            <p className="text-jade-400 text-xs mt-2 font-display tracking-wider">✓ Message visible to players</p>
          )}
        </div>

        {/* Main panel */}
        <div className="card">
          <div className="flex border-b border-obsidian-700 overflow-x-auto">
            {tabs.map(t => (
              <button
                key={t.key}
                className={`tab ${panel === t.key ? 'tab-active' : ''}`}
                onClick={() => setPanel(t.key)}
              >
                {t.label}
                {t.key === 'initiative' && session?.combatMode && (
                  <span className="ml-2 w-2 h-2 rounded-full bg-ember-500 inline-block" />
                )}
              </button>
            ))}
          </div>
          <div className="p-4">
            {panel === 'overview' && (
              <PartyOverview
                characters={characters}
                session={session}
                library={conditionLibrary}
                rules={conditionRules}
                partyId={partyId}
                onViewSheet={c => { setSheetChar(c); setSheetTab('core') }}
              />
            )}
            {panel === 'initiative' && session && (
              <InitiativeTracker
                session={session}
                characters={characters}
                encounters={encounters}
                partyId={partyId}
                library={conditionLibrary}
                rules={conditionRules}
              />
            )}
            {panel === 'encounters' && (
              <EncounterManager encounters={encounters} partyId={partyId} />
            )}
            {panel === 'conditions' && (
              <ConditionManager
                customConditions={customConditions}
                rules={conditionRules}
                library={conditionLibrary}
                partyId={partyId}
              />
            )}
            {panel === 'notes' && (
              <div>
                <div className="mb-4">
                  <p className="section-title mb-0">My Notes</p>
                  <p className="text-ash-400 text-xs mt-0.5">Private — only you can see these</p>
                </div>
                <NotesList
                  ownerId={userId}
                  ownerType="dm"
                  partyId={partyId}
                />
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Character sheet modal */}
      {sheetChar && (
        <div
          className="fixed inset-0 z-50 bg-obsidian-950/90 backdrop-blur flex items-start justify-center overflow-y-auto py-8 px-4"
          onClick={e => { if (e.target === e.currentTarget) setSheetChar(null) }}
        >
          <div className="w-full max-w-3xl animate-slide-up">
            <div className="flex items-center justify-between mb-4">
              {/* Use live data from characters array so modal stays in sync */}
              <h2 className="font-display text-lg text-ash-100">
                {(characters.find(c => c.id === sheetChar.id) ?? sheetChar).name}&apos;s Sheet
              </h2>
              <button className="btn-ghost text-xs" onClick={() => setSheetChar(null)}>✕ Close</button>
            </div>

            <div className="space-y-4">
              {(() => {
                const live = characters.find(c => c.id === sheetChar.id) ?? sheetChar
                const system = characterSystem(live)
                const tabs = sheetTabsFor(live)
                // Guard against a stale tab key not present in this system's tab set.
                const activeTab = tabs.some(t => t.key === sheetTab) ? sheetTab : 'core'
                return (
                  <>
                    {system === 'cosmere'
                      ? <CosmereHeader character={live} readonly />
                      : <CharacterHeader character={live} readonly />}
                    <div className="card">
                      <div className="flex border-b border-obsidian-700 overflow-x-auto">
                        {tabs.map(t => (
                          <button
                            key={t.key}
                            className={`tab whitespace-nowrap ${activeTab === t.key ? 'tab-active' : ''}`}
                            onClick={() => setSheetTab(t.key)}
                          >
                            {t.label}
                          </button>
                        ))}
                      </div>
                      <div className="p-4">
                        {system === 'cosmere' ? (
                          <>
                            {activeTab === 'core'      && <CosmereStatsTab character={live} readonly />}
                            {activeTab === 'combat'    && <CosmereCombatTab character={live} readonly />}
                            {activeTab === 'attacks'   && <CosmereAttacksTab character={live} readonly />}
                            {activeTab === 'talents'   && <TalentsTab character={live} readonly />}
                            {activeTab === 'goals'     && <GoalsTab character={live} readonly />}
                            {activeTab === 'inventory' && <CosmereInventoryTab character={live} readonly />}
                            {activeTab === 'notes'     && <NotesTab character={live} readonly />}
                          </>
                        ) : (
                          <>
                            {activeTab === 'core'      && <CoreStatsTab character={live} readonly />}
                            {activeTab === 'combat'    && <CombatTab character={live} readonly />}
                            {activeTab === 'attacks'   && <AttacksTab character={live} readonly />}
                            {activeTab === 'spells'    && <SpellsTab character={live} readonly />}
                            {activeTab === 'features'  && <FeaturesTab character={live} readonly />}
                            {activeTab === 'inventory' && <InventoryTab character={live} readonly />}
                            {activeTab === 'notes'     && <NotesTab character={live} readonly />}
                          </>
                        )}
                      </div>
                    </div>
                  </>
                )
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function Loader() {
  return (
    <div className="min-h-screen bg-obsidian-950 flex items-center justify-center">
      <div className="text-center">
        <div className="w-8 h-8 border-2 border-ember-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-ash-400 font-display text-sm tracking-wider">Loading DM dashboard…</p>
      </div>
    </div>
  )
}
