import { useState } from 'react'
import type { Session, Character, InitiativeEntry, Encounter, ConditionDefinition, ConditionRule } from '../../types'
import { updateSession } from '../../lib/db'
import { applyConditionRules } from '../../lib/conditions'
import ConditionSelector from './ConditionSelector'

interface Props {
  session: Session
  characters: Character[]
  encounters: Encounter[]
  partyId: string
  library: ConditionDefinition[]
  rules: ConditionRule[]
}

function genId() { return Math.random().toString(36).slice(2, 9) }

export default function InitiativeTracker({ session, characters, encounters, partyId, library, rules }: Props) {
  const [addingCreature, setAddingCreature] = useState(false)
  const [newCreature, setNewCreature] = useState({ name: '', hp: '', ac: '', initiative: '', qty: '1' })
  const [editingHp, setEditingHp] = useState<string | null>(null)
  const [hpDelta, setHpDelta] = useState('')
  const [hpMode, setHpMode] = useState<'damage' | 'heal'>('damage')
  const [encounterMenuOpen, setEncounterMenuOpen] = useState(false)

  const list = session.initiative

  async function update(data: Partial<Session>) {
    await updateSession(partyId, data)
  }

  // ── Turn management ──────────────────────────────────────────
  async function nextTurn() {
    const visibleCount = list.length
    if (visibleCount === 0) return
    const next = (session.currentTurn + 1) % visibleCount
    const newRound = next === 0 ? session.round + 1 : session.round
    await update({ currentTurn: next, round: newRound })
  }

  async function prevTurn() {
    if (list.length === 0) return
    const prev = (session.currentTurn - 1 + list.length) % list.length
    await update({ currentTurn: prev })
  }

  // ── Add players ──────────────────────────────────────────────
  async function addPlayers() {
    const existing = new Set(list.map(e => e.characterId).filter(Boolean))
    const toAdd: InitiativeEntry[] = characters
      .filter(c => !existing.has(c.id))
      .map(c => ({
        id: genId(),
        type: 'player' as const,
        characterId: c.id,
        name: c.name || 'Unnamed',
        hp: { current: c.hp.current, max: c.hp.max },
        ac: c.ac,
        initiative: Math.floor(Math.random() * 20) + 1,
        conditions: [],
        visible: true,
        deathSaves: { successes: 0, failures: 0 },
      }))
    const sorted = [...list, ...toAdd].sort((a, b) => b.initiative - a.initiative)
    await update({ initiative: sorted, currentTurn: 0 })
  }

  // ── Add creature manually ────────────────────────────────────
  async function addCreature() {
    const qty = parseInt(newCreature.qty) || 1
    const creatures: InitiativeEntry[] = Array.from({ length: qty }, (_, i) => ({
      id: genId(),
      type: 'creature' as const,
      name: qty > 1 ? `${newCreature.name} ${i + 1}` : newCreature.name,
      hp: { current: parseInt(newCreature.hp) || 10, max: parseInt(newCreature.hp) || 10 },
      ac: parseInt(newCreature.ac) || 10,
      initiative: parseInt(newCreature.initiative) || Math.floor(Math.random() * 20) + 1,
      conditions: [],
      visible: false,
      deathSaves: { successes: 0, failures: 0 },
    }))
    const sorted = [...list, ...creatures].sort((a, b) => b.initiative - a.initiative)
    await update({ initiative: sorted })
    setAddingCreature(false)
    setNewCreature({ name: '', hp: '', ac: '', initiative: '', qty: '1' })
  }

  // ── Load encounter ───────────────────────────────────────────
  async function loadEncounter(enc: Encounter) {
    const creatures: InitiativeEntry[] = enc.creatures.flatMap(c =>
      Array.from({ length: c.quantity }, (_, i) => ({
        id: genId(),
        type: 'creature' as const,
        name: c.quantity > 1 ? `${c.name} ${i + 1}` : c.name,
        hp: { current: c.maxHp, max: c.maxHp },
        ac: c.ac,
        initiative: Math.floor(Math.random() * 20) + 1 + c.initiativeBonus,
        conditions: [],
        visible: false,
        deathSaves: { successes: 0, failures: 0 },
      }))
    )
    const sorted = [...list, ...creatures].sort((a, b) => b.initiative - a.initiative)
    await update({ initiative: sorted })
  }

  // ── Per-entry mutations ──────────────────────────────────────
  async function updateEntry(id: string, patch: Partial<InitiativeEntry>) {
    await update({ initiative: list.map(e => e.id === id ? { ...e, ...patch } : e) })
  }

  async function removeEntry(id: string) {
    const filtered = list.filter(e => e.id !== id)
    const newTurn = Math.min(session.currentTurn, Math.max(0, filtered.length - 1))
    await update({ initiative: filtered, currentTurn: newTurn })
  }

  async function applyHpChange(id: string) {
    const n = parseInt(hpDelta)
    if (!n || n <= 0) return
    const entry = list.find(e => e.id === id)
    if (!entry) return
    const newCurrent = hpMode === 'damage'
      ? Math.max(0, entry.hp.current - n)
      : Math.min(entry.hp.max, entry.hp.current + n)
    await updateEntry(id, { hp: { ...entry.hp, current: newCurrent } })
    setEditingHp(null)
    setHpDelta('')
  }

  async function moveEntry(id: string, dir: 'up' | 'down') {
    const idx = list.findIndex(e => e.id === id)
    if (idx < 0) return
    const next = dir === 'up' ? idx - 1 : idx + 1
    if (next < 0 || next >= list.length) return
    const newList = [...list]
    ;[newList[idx], newList[next]] = [newList[next], newList[idx]]
    await update({ initiative: newList })
  }

  async function clearAll() {
    await update({ initiative: [], currentTurn: 0, round: 1, combatMode: false })
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex items-center gap-2 flex-wrap">
        <button className="btn-ghost text-xs" onClick={addPlayers}>+ Add Players</button>
        <button className="btn-ghost text-xs" onClick={() => setAddingCreature(true)}>+ Creature</button>

        {/* Encounter loader */}
        {encounters.length > 0 && (
          <div className="relative">
            <button
              className="btn-ghost text-xs"
              onClick={() => setEncounterMenuOpen(o => !o)}
            >
              Load Encounter ▾
            </button>
            {encounterMenuOpen && (
              <div className="absolute left-0 top-full mt-1 z-50 bg-obsidian-800 border border-obsidian-600 rounded-lg p-1 shadow-xl min-w-[180px] animate-slide-up">
                {encounters.map(enc => (
                  <button
                    key={enc.id}
                    className="w-full text-left text-xs px-3 py-2 hover:bg-obsidian-700 text-ash-300 rounded"
                    onClick={() => { loadEncounter(enc); setEncounterMenuOpen(false) }}
                  >
                    {enc.name}
                    <span className="text-ash-600 ml-2">({enc.creatures.reduce((s, c) => s + c.quantity, 0)} creatures)</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="ml-auto flex items-center gap-2">
          {list.length > 0 && (
            <>
              <span className="text-ash-500 text-xs font-display">Round {session.round}</span>
              <button className="btn-ghost text-xs" onClick={prevTurn}>◀</button>
              <button className="btn-primary text-xs px-3 py-1" onClick={nextTurn}>Next Turn ▶</button>
              <button className="text-ash-600 hover:text-crimson-400 text-xs transition-colors ml-2" onClick={clearAll}>Clear</button>
            </>
          )}
        </div>
      </div>

      {/* Add creature form */}
      {addingCreature && (
        <div className="card-inner p-3 animate-slide-up">
          <p className="section-title mb-3">Add Creature</p>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
            <div className="md:col-span-2">
              <label className="label">Name</label>
              <input className="input" value={newCreature.name} placeholder="Goblin" onChange={e => setNewCreature(p => ({ ...p, name: e.target.value }))} />
            </div>
            <div>
              <label className="label">HP</label>
              <input className="input font-mono" type="number" value={newCreature.hp} placeholder="7" onChange={e => setNewCreature(p => ({ ...p, hp: e.target.value }))} />
            </div>
            <div>
              <label className="label">AC</label>
              <input className="input font-mono" type="number" value={newCreature.ac} placeholder="15" onChange={e => setNewCreature(p => ({ ...p, ac: e.target.value }))} />
            </div>
            <div>
              <label className="label">Initiative</label>
              <input className="input font-mono" type="number" value={newCreature.initiative} placeholder="Roll" onChange={e => setNewCreature(p => ({ ...p, initiative: e.target.value }))} />
            </div>
            <div>
              <label className="label">Qty</label>
              <input className="input font-mono" type="number" min="1" max="20" value={newCreature.qty} onChange={e => setNewCreature(p => ({ ...p, qty: e.target.value }))} />
            </div>
          </div>
          <div className="flex gap-2 mt-3">
            <button className="btn-primary flex-1 text-xs" onClick={addCreature} disabled={!newCreature.name}>Add</button>
            <button className="btn-ghost flex-1 text-xs" onClick={() => setAddingCreature(false)}>Cancel</button>
          </div>
        </div>
      )}

      {/* Initiative list */}
      {list.length === 0 ? (
        <div className="card-inner p-8 text-center">
          <p className="text-ash-600 text-sm">No combatants yet. Add players or creatures to begin.</p>
        </div>
      ) : (
        <div className="space-y-1.5">
          {list.map((entry, idx) => {
            const isActive = idx === session.currentTurn
            const pct = entry.hp.max > 0 ? (entry.hp.current / entry.hp.max) * 100 : 0
            const barColor = pct > 60 ? 'bg-jade-500' : pct > 30 ? 'bg-ember-400' : pct > 0 ? 'bg-crimson-500' : 'bg-crimson-800'

            return (
              <div
                key={entry.id}
                className={`rounded-lg border transition-all duration-200 ${
                  isActive
                    ? 'border-ember-500 bg-obsidian-700 ember-glow'
                    : 'border-obsidian-700 bg-obsidian-800/60'
                } ${!entry.visible ? 'opacity-60' : ''}`}
              >
                <div className="p-2.5">
                  <div className="flex items-center gap-2">
                    {/* Initiative value — editable input that re-sorts on commit */}
                    <input
                      type="number"
                      inputMode="numeric"
                      className={`[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none w-9 h-9 rounded text-center font-mono font-bold text-sm flex-shrink-0 border-0 outline-none transition-colors ${
                        isActive
                          ? 'bg-ember-500 text-white'
                          : 'bg-obsidian-700 text-ash-300 focus:bg-obsidian-600'
                      }`}
                      value={entry.initiative}
                      onChange={e => {
                        const n = parseInt(e.target.value)
                        if (!isNaN(n)) updateEntry(entry.id, { initiative: n })
                      }}
                      onBlur={async () => {
                        // Re-sort the list by initiative descending when focus leaves
                        const sorted = [...list].sort((a, b) => b.initiative - a.initiative)
                        await update({ initiative: sorted })
                      }}
                    />

                    {/* Name + type */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={`font-display text-sm truncate ${isActive ? 'text-ash-100' : 'text-ash-200'}`}>
                          {entry.name}
                        </span>
                        {entry.type === 'creature' && (
                          <span className={`text-[10px] font-display tracking-wider px-1.5 py-0.5 rounded-full border ${
                            entry.visible
                              ? 'border-ash-600 text-ash-500'
                              : 'border-obsidian-600 text-obsidian-500'
                          }`}>
                            {entry.visible ? 'VISIBLE' : 'HIDDEN'}
                          </span>
                        )}
                      </div>
                      {/* HP bar */}
                      <div className="flex items-center gap-2 mt-1">
                        <div className="flex-1 h-1.5 rounded-full bg-obsidian-700 overflow-hidden">
                          <div className={`h-full rounded-full transition-all duration-500 ${barColor}`} style={{ width: `${pct}%` }} />
                        </div>
                        <button
                          className="font-mono text-xs text-ash-400 hover:text-ash-100 transition-colors flex-shrink-0"
                          onClick={() => setEditingHp(editingHp === entry.id ? null : entry.id)}
                        >
                          {entry.hp.current}/{entry.hp.max}
                        </button>
                        <span className="text-ash-600 text-xs flex-shrink-0">AC {entry.ac}</span>
                      </div>
                    </div>

                    {/* Controls */}
                    <div className="flex items-center gap-1 flex-shrink-0">
                      {entry.type === 'creature' && (
                        <button
                          className={`text-xs px-1.5 py-0.5 rounded transition-colors ${
                            entry.visible ? 'text-ash-400 hover:text-ash-200' : 'text-ash-600 hover:text-ash-400'
                          }`}
                          onClick={() => updateEntry(entry.id, { visible: !entry.visible })}
                          title="Toggle visibility in General View"
                        >
                          {entry.visible ? '👁' : '🙈'}
                        </button>
                      )}
                      <button className="text-ash-600 hover:text-ash-400 text-xs px-1" onClick={() => moveEntry(entry.id, 'up')}>▲</button>
                      <button className="text-ash-600 hover:text-ash-400 text-xs px-1" onClick={() => moveEntry(entry.id, 'down')}>▼</button>
                      <button
                        className="text-ash-600 hover:text-crimson-400 text-xs px-1 transition-colors"
                        onClick={() => removeEntry(entry.id)}
                      >✕</button>
                    </div>
                  </div>

                  {/* HP editor */}
                  {editingHp === entry.id && (
                    <div className="flex items-center gap-2 mt-2 pt-2 border-t border-obsidian-700 animate-slide-up">
                      <input
                        className="input w-16 font-mono text-center text-sm"
                        type="number" min="1" autoFocus
                        value={hpDelta}
                        placeholder="Amt"
                        onChange={e => setHpDelta(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && applyHpChange(entry.id)}
                      />
                      <button
                        className={`px-2 py-1 rounded text-xs font-display ${hpMode === 'damage' ? 'bg-crimson-600 text-white' : 'bg-obsidian-700 text-ash-400'}`}
                        onClick={() => setHpMode('damage')}
                      >DMG</button>
                      <button
                        className={`px-2 py-1 rounded text-xs font-display ${hpMode === 'heal' ? 'bg-jade-500 text-obsidian-950' : 'bg-obsidian-700 text-ash-400'}`}
                        onClick={() => setHpMode('heal')}
                      >HEAL</button>
                      <button className="btn-primary text-xs px-3 py-1" onClick={() => applyHpChange(entry.id)}>Apply</button>
                    </div>
                  )}

                  {/* Conditions */}
                  <div className="mt-1.5 pl-11">
                    <ConditionSelector
                      active={entry.conditions}
                      library={library}
                      onChange={conditions => updateEntry(entry.id, { conditions: applyConditionRules(conditions, rules, library) })}
                    />
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
