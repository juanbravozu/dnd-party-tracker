import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { PartyProvider, useParty } from '../hooks/useParty'
import { getPartyByCode, subscribeCustomConditions } from '../lib/db'
import type { Party, Character, InitiativeEntry, ActiveCondition, ConditionDefinition, CustomCondition } from '../types'
import { SYSTEMS, partySystem, characterSystem } from '../types'
import { mergeConditionLibrary, getConditionDef } from '../lib/conditions'
import HpBar from '../components/shared/HpBar'

export default function GeneralView() {
  const { code } = useParams<{ code: string }>()
  const [party, setParty] = useState<Party | null>(null)
  const [fetching, setFetching] = useState(true)

  useEffect(() => {
    if (!code) return
    getPartyByCode(code).then(p => { setParty(p); setFetching(false) })
  }, [code])

  if (fetching) return <Loader />
  if (!party) return (
    <div className="min-h-screen bg-obsidian-950 flex items-center justify-center">
      <p className="text-ash-400 font-display">Party not found.</p>
    </div>
  )

  return (
    <PartyProvider partyId={party.id}>
      <GeneralDashboard party={party} />
    </PartyProvider>
  )
}

function GeneralDashboard({ party }: { party: Party }) {
  const { session, characters, partyId } = useParty()
  const [customConditions, setCustomConditions] = useState<CustomCondition[]>([])

  useEffect(() => {
    return subscribeCustomConditions(partyId, setCustomConditions)
  }, [partyId])

  const library = mergeConditionLibrary(customConditions)
  const acLabel = SYSTEMS[partySystem(party)].labels.ac

  const visibleInitiative = session?.initiative.filter(e => e.visible) ?? []
  const isInCombat = session?.combatMode && visibleInitiative.length > 0

  // Read from localStorage so the link survives new tabs and fresh sessions
  const role = localStorage.getItem(`role_${party.code}`)
  const uid = localStorage.getItem(`uid_${party.code}`)

  const backLink = role === 'dm'
    ? { href: `/party/${party.code}/dm`, label: '← DM View' }
    : uid
      ? { href: `/party/${party.code}/player/${uid}`, label: '← My Character' }
      : null

  return (
    <div className="min-h-screen bg-obsidian-950 flex flex-col">
      {/* Header */}
      <header className="border-b border-obsidian-800 px-6 py-3 flex flex-wrap items-center justify-between gap-y-2">
        <div className="flex items-center gap-3 min-w-0">
          {backLink && (
            <>
              <a href={backLink.href} className="text-ash-400 hover:text-ash-300 text-sm transition-colors font-display tracking-wide">
                {backLink.label}
              </a>
              <span className="text-obsidian-600">|</span>
            </>
          )}
          <h1 className="font-display text-lg text-ash-200 truncate">{party.name}</h1>
          <span className="font-mono text-xs text-ash-400 bg-obsidian-800 px-2 py-0.5 rounded">{party.code}</span>
        </div>
        <nav aria-label="General view" className="flex items-center gap-3">
          {isInCombat && (
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-crimson-500 animate-pulse" />
              <span className="text-crimson-400 font-display text-xs tracking-widest">COMBAT — ROUND {session!.round}</span>
            </div>
          )}
          <a
            href={`/party/${party.code}/map`}
            className="btn-ghost text-xs"
          >
            🗺 Map
          </a>
        </nav>
      </header>

      {/* DM Message banner */}
      {session?.dmMessageVisible && session.dmMessage && (
        <div className="bg-ember-600/15 border-b border-ember-600/40 px-6 py-3 animate-slide-up">
          <div className="max-w-4xl mx-auto flex items-center gap-3">
            <span className="text-ember-400 font-display text-xs tracking-widest flex-shrink-0">DM MESSAGE</span>
            <p className="text-ash-100 text-sm">{session.dmMessage}</p>
          </div>
        </div>
      )}

      <main className="flex-1 flex gap-0 overflow-hidden">
        {/* Party HP panel */}
        <div className={`${isInCombat ? 'w-1/2 border-r border-obsidian-800' : 'w-full'} p-6 overflow-y-auto transition-all duration-500`}>
          <p className="section-title">Party</p>
          <div className={`grid gap-3 ${isInCombat ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'}`}>
            {characters.map(char => {
              // Pull conditions assigned by DM from the initiative entry for this character
              const initiativeEntry = session?.initiative.find(e => e.characterId === char.id)
              return (
                <CharacterCard
                  key={char.id}
                  character={char}
                  compact={isInCombat}
                  conditions={initiativeEntry?.conditions ?? []}
                  library={library}
                  acLabel={acLabel}
                />
              )
            })}
            {characters.length === 0 && (
              <p className="text-ash-400 text-sm col-span-full text-center py-8">
                Waiting for players to create their characters…
              </p>
            )}
          </div>
        </div>

        {/* Initiative panel (combat only) */}
        {isInCombat && session && (
          <div className="w-1/2 p-6 overflow-y-auto animate-fade-in">
            <p className="section-title">Initiative Order</p>
            <div className="space-y-2">
              {visibleInitiative.map((entry, idx) => (
                <InitiativeCard
                  key={entry.id}
                  entry={entry}
                  isActive={idx === session.currentTurn % visibleInitiative.length}
                  isCurrent={entry.id === visibleInitiative[session.currentTurn % visibleInitiative.length]?.id}
                  library={library}
                  acLabel={acLabel}
                />
              ))}
              {visibleInitiative.length === 0 && (
                <p className="text-ash-400 text-sm text-center py-8">No combatants visible</p>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  )
}

function CharacterCard({ character, compact, conditions = [], library, acLabel }: {
  character: Character
  compact: boolean
  conditions?: ActiveCondition[]
  library: ConditionDefinition[]
  acLabel: string
  key?: React.Key
}) {
  const { hp } = character
  const pct = hp.max > 0 ? (hp.current / hp.max) * 100 : 0
  const isDead = hp.current === 0
  const cosmere = character.cosmere
  const identity = characterSystem(character) === 'cosmere'
    ? `${cosmere?.ancestry ?? ''} ${cosmere?.path ?? ''} ${character.level > 0 ? `· Lv ${character.level}` : ''}`.trim()
    : `${character.race} ${character.class} ${character.level > 0 ? `· Lv ${character.level}` : ''}`.trim()

  return (
    <div className={`card p-4 transition-all duration-300 ${isDead ? 'border-crimson-800/60' : ''}`}>
      <div className="flex items-start justify-between mb-2">
        <div>
          <p className="font-display text-sm text-ash-100">{character.name || 'Unnamed'}</p>
          <p className="text-ash-400 text-xs">{identity || '—'}</p>
        </div>
        {isDead && (
          <span className="text-crimson-500 font-display text-[10px] tracking-widest animate-pulse-slow">DOWN</span>
        )}
      </div>

      {/* HP display */}
      <div className="mb-1.5">
        <div className="flex items-center justify-between mb-1">
          <span className="text-ash-400 text-xs">HP</span>
          <div className="flex items-center gap-1.5">
            {hp.temp > 0 && <span className="text-arcane-400 text-xs font-mono">+{hp.temp}</span>}
            <span className={`font-mono text-sm font-medium ${
              pct > 60 ? 'text-jade-400' :
              pct > 30 ? 'text-ember-400' :
              pct > 0  ? 'text-crimson-400' :
                         'text-crimson-600'
            }`}>
              {hp.current} / {hp.max}
            </span>
          </div>
        </div>
        <HpBar current={hp.current} max={hp.max} temp={hp.temp} size="md" />
      </div>

      {/* Stats row */}
      <div className="flex gap-3 text-xs text-ash-400">
        <span>{acLabel} <span className="text-ash-300 font-mono">{character.ac}</span></span>
      </div>

      {/* Active conditions from DM */}
      {conditions.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-2">
          {conditions.map(item => {
            const def = getConditionDef(item.conditionId, library)
            const name = def?.name ?? item.conditionId
            const level = item.level ?? 1
            return (
              <span key={item.conditionId} className="text-[10px] px-1.5 py-0.5 rounded-full border border-crimson-700/60 text-crimson-400 font-display tracking-wide">
                {name}{def?.hasLevels ? ` · ${level}` : ''}
              </span>
            )
          })}
        </div>
      )}

      {/* Death saves */}
      {isDead && (
        <div className="mt-2 pt-2 border-t border-obsidian-700 flex justify-center gap-5">
          <div className="flex gap-1 items-center">
            <span className="text-ash-400 text-[10px]">Success</span>
            {[0,1,2].map(i => (
              <div key={i} className={`w-3 h-3 rounded-full border ${i < character.deathSaves.successes ? 'bg-jade-500 border-jade-500' : 'border-ash-600'}`} />
            ))}
          </div>
          <div className="flex gap-1 items-center">
            <span className="text-ash-400 text-[10px]">Fail</span>
            {[0,1,2].map(i => (
              <div key={i} className={`w-3 h-3 rounded-full border ${i < character.deathSaves.failures ? 'bg-crimson-500 border-crimson-500' : 'border-ash-600'}`} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function InitiativeCard({ entry, isActive, library, acLabel }: {
  entry: InitiativeEntry
  isActive: boolean
  isCurrent: boolean
  library: ConditionDefinition[]
  acLabel: string
  key?: React.Key
}) {
  const pct = entry.hp.max > 0 ? (entry.hp.current / entry.hp.max) * 100 : 0
  const barColor = pct > 60 ? 'bg-jade-500' : pct > 30 ? 'bg-ember-400' : pct > 0 ? 'bg-crimson-500' : 'bg-crimson-800'

  return (
    <div className={`rounded-lg border p-3 transition-all duration-300 ${
      isActive
        ? 'border-ember-500 bg-obsidian-700 scale-[1.02] ember-glow'
        : 'border-obsidian-700 bg-obsidian-800/60'
    }`}>
      <div className="flex items-center gap-3">
        {/* Initiative badge */}
        <div className={`w-10 h-10 rounded flex items-center justify-center font-mono font-bold flex-shrink-0 text-sm ${
          isActive ? 'bg-ember-500 text-white' : 'bg-obsidian-700 text-ash-300'
        }`}>
          {entry.initiative}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between">
            <span className={`font-display text-sm truncate ${isActive ? 'text-ash-100' : 'text-ash-300'}`}>
              {entry.name}
            </span>
            <span className="text-ash-400 text-xs ml-2 flex-shrink-0">{acLabel} {entry.ac}</span>
          </div>

          {/* HP bar */}
          <div className="flex items-center gap-2 mt-1">
            <div className="flex-1 h-1.5 rounded-full bg-obsidian-700 overflow-hidden">
              <div className={`h-full rounded-full transition-all duration-500 ${barColor}`} style={{ width: `${pct}%` }} />
            </div>
            <span className="font-mono text-xs text-ash-400 flex-shrink-0">{entry.hp.current}/{entry.hp.max}</span>
          </div>

          {/* Conditions */}
          {entry.conditions.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1.5">
              {entry.conditions.map(item => {
                const def = getConditionDef(item.conditionId, library)
                const name = def?.name ?? item.conditionId
                const level = item.level ?? 1
                return (
                  <span key={item.conditionId} className="text-[10px] px-1.5 py-0.5 rounded-full border border-ash-600 text-ash-400">
                    {name}{def?.hasLevels ? ` · ${level}` : ''}
                  </span>
                )
              })}
            </div>
          )}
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
        <p className="text-ash-400 font-display text-sm tracking-wider">Opening the stage…</p>
      </div>
    </div>
  )
}
