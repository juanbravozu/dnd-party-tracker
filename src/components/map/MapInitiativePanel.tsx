import { useState } from 'react'
import type { Session, Character, InitiativeEntry } from '../../types'
import { updateSession } from '../../lib/db'

interface Props {
  session: Session
  characters: Character[]
  partyId: string
  isDM: boolean
  onClose: () => void
}

export default function MapInitiativePanel({ session, characters, partyId, isDM, onClose }: Props) {
  const { initiative, currentTurn, round, combatMode } = session
  const [editingHp, setEditingHp] = useState<string | null>(null)
  const [hpDelta, setHpDelta] = useState('')
  const [hpMode, setHpMode] = useState<'damage' | 'heal'>('damage')

  const visibleEntries: InitiativeEntry[] = isDM
    ? initiative
    : initiative.filter(e => e.visible)

  async function updateEntry(id: string, patch: Partial<InitiativeEntry>) {
    await updateSession(partyId, { initiative: initiative.map(e => e.id === id ? { ...e, ...patch } : e) })
  }

  async function applyHpChange(id: string) {
    const n = parseInt(hpDelta)
    if (!n || n <= 0) return
    const entry = initiative.find(e => e.id === id)
    if (!entry) return
    const newCurrent = hpMode === 'damage'
      ? Math.max(0, entry.hp.current - n)
      : Math.min(entry.hp.max, entry.hp.current + n)
    await updateEntry(id, { hp: { ...entry.hp, current: newCurrent } })
    setEditingHp(null)
    setHpDelta('')
  }

  async function toggleCombat() {
    await updateSession(partyId, { combatMode: !combatMode })
  }

  async function nextTurn() {
    if (initiative.length === 0) return
    const next = (currentTurn + 1) % initiative.length
    const newRound = next === 0 ? round + 1 : round
    await updateSession(partyId, { currentTurn: next, round: newRound })
  }

  async function prevTurn() {
    if (initiative.length === 0) return
    const prev = (currentTurn - 1 + initiative.length) % initiative.length
    await updateSession(partyId, { currentTurn: prev })
  }

  function hpColor(hp: InitiativeEntry['hp']): string {
    if (hp.max === 0) return 'text-ash-400'
    const pct = hp.current / hp.max
    if (pct <= 0) return 'text-crimson-400'
    if (pct < 0.35) return 'text-crimson-400'
    if (pct < 0.65) return 'text-yellow-400'
    return 'text-jade-400'
  }

  return (
    <div className="h-full flex flex-col bg-obsidian-900 border-l border-obsidian-700 w-52 flex-shrink-0">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-obsidian-700 flex-shrink-0">
        <div>
          <p className="font-display text-xs text-ash-300 tracking-wider">Initiative</p>
          {combatMode && <p className="text-ash-600 text-xs font-mono">Round {round}</p>}
        </div>
        <button onClick={onClose} className="text-ash-500 hover:text-ash-300 text-sm">✕</button>
      </div>

      {/* DM combat controls */}
      {isDM && (
        <div className="px-3 py-2 border-b border-obsidian-700 space-y-2 flex-shrink-0">
          <button
            onClick={toggleCombat}
            className={`w-full text-xs py-1.5 rounded font-display tracking-wider transition-all ${
              combatMode
                ? 'bg-crimson-600/80 border border-crimson-500 text-white'
                : 'border border-obsidian-600 text-ash-400 hover:border-ash-500 hover:text-ash-200'
            }`}
          >
            {combatMode ? '⚔ End Combat' : '⚔ Start Combat'}
          </button>

          {combatMode && initiative.length > 0 && (
            <div className="flex gap-1.5">
              <button
                onClick={prevTurn}
                className="flex-1 text-xs py-1 rounded border border-obsidian-600 text-ash-400 hover:border-ash-500 hover:text-ash-200 transition-colors"
              >
                ◀ Prev
              </button>
              <button
                onClick={nextTurn}
                className="flex-1 text-xs py-1 rounded bg-ember-600/80 border border-ember-500 text-white hover:bg-ember-500/80 transition-colors font-display"
              >
                Next ▶
              </button>
            </div>
          )}
        </div>
      )}

      {/* Entry list */}
      <div className="flex-1 overflow-y-auto min-h-0">
        {visibleEntries.length === 0 ? (
          <p className="text-ash-600 text-xs text-center py-6 px-3">
            {isDM ? 'Add combatants from the DM View' : 'No combatants yet'}
          </p>
        ) : (
          <div className="py-1">
            {visibleEntries.map((entry, idx) => {
              const globalIdx = isDM ? idx : initiative.indexOf(entry)
              const isActive = combatMode && globalIdx === currentTurn
              const isDead = entry.hp.current <= 0
              const isEditingThis = editingHp === entry.id
              return (
                <div key={entry.id}>
                  <div
                    className={`flex items-center gap-2 px-3 py-2 transition-colors ${
                      isActive
                        ? 'bg-ember-500/15 border-l-2 border-ember-500'
                        : 'border-l-2 border-transparent'
                    }`}
                  >
                    <span className="font-mono text-xs text-ash-600 w-5 flex-shrink-0 text-right">
                      {entry.initiative}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className={`text-xs font-display truncate leading-tight ${
                        isActive ? 'text-ember-300' : isDead ? 'text-ash-600 line-through' : 'text-ash-200'
                      }`}>
                        {entry.name}
                      </p>
                      {(entry.visible || isDM) && (
                        <button
                          className={`text-xs font-mono leading-tight ${hpColor(entry.hp)} ${
                            isDM ? 'hover:underline cursor-pointer' : 'cursor-default'
                          }`}
                          onClick={() => {
                            if (!isDM) return
                            if (isEditingThis) { setEditingHp(null); setHpDelta('') }
                            else { setEditingHp(entry.id); setHpDelta(''); setHpMode('damage') }
                          }}
                          title={isDM ? 'Click to edit HP' : undefined}
                        >
                          {entry.hp.current}/{entry.hp.max}
                        </button>
                      )}
                    </div>
                    {isActive && <span className="text-ember-400 text-xs flex-shrink-0">▶</span>}
                  </div>

                  {/* Inline HP editor — DM only */}
                  {isDM && isEditingThis && (
                    <div className="px-3 pb-2 space-y-1.5">
                      <div className="flex gap-1">
                        <button
                          onClick={() => setHpMode('damage')}
                          className={`flex-1 text-xs py-0.5 rounded border transition-colors ${
                            hpMode === 'damage'
                              ? 'bg-crimson-700/60 border-crimson-600 text-crimson-300'
                              : 'border-obsidian-600 text-ash-500 hover:border-ash-500'
                          }`}
                        >
                          Dmg
                        </button>
                        <button
                          onClick={() => setHpMode('heal')}
                          className={`flex-1 text-xs py-0.5 rounded border transition-colors ${
                            hpMode === 'heal'
                              ? 'bg-jade-500/20 border-jade-600 text-jade-300'
                              : 'border-obsidian-600 text-ash-500 hover:border-ash-500'
                          }`}
                        >
                          Heal
                        </button>
                      </div>
                      <div className="flex gap-1">
                        <input
                          type="number"
                          min="1"
                          className="input text-xs flex-1 py-0.5 px-1.5"
                          placeholder="Amount"
                          value={hpDelta}
                          onChange={e => setHpDelta(e.target.value)}
                          onKeyDown={e => {
                            if (e.key === 'Enter') applyHpChange(entry.id)
                            if (e.key === 'Escape') { setEditingHp(null); setHpDelta('') }
                          }}
                          autoFocus
                        />
                        <button
                          className="btn-primary text-xs px-2 py-0.5"
                          onClick={() => applyHpChange(entry.id)}
                        >
                          ✓
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
