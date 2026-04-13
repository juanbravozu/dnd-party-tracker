import { useState } from 'react'
import type { Encounter, EncounterCreature } from '../../types'
import { createEncounter, updateEncounter, deleteEncounter } from '../../lib/db'

interface Props {
  encounters: Encounter[]
  partyId: string
}

function genId() { return Math.random().toString(36).slice(2, 9) }

const CREATURE_TYPES = ['Beast','Dragon','Elemental','Fey','Fiend','Giant','Humanoid','Monstrosity','Ooze','Plant','Undead','Construct','Celestial','Aberration']

const blankCreature = (): EncounterCreature => ({
  id: genId(), name: '', maxHp: 10, ac: 10, initiativeBonus: 0, type: 'Humanoid', quantity: 1
})

export default function EncounterManager({ encounters, partyId }: Props) {
  const [editing, setEditing] = useState<Encounter | null>(null)
  const [creating, setCreating] = useState(false)
  const [expandedId, setExpandedId] = useState<string | null>(null)

  function startNew() {
    setEditing({
      id: '',
      partyId,
      name: '',
      description: '',
      creatures: [blankCreature()],
      createdAt: Date.now(),
    })
    setCreating(true)
  }

  async function save() {
    if (!editing) return
    if (creating) {
      await createEncounter({
        partyId: editing.partyId,
        name: editing.name,
        description: editing.description,
        creatures: editing.creatures,
        createdAt: Date.now(),
      })
    } else {
      await updateEncounter(editing.id, {
        name: editing.name,
        description: editing.description,
        creatures: editing.creatures,
      })
    }
    setEditing(null)
    setCreating(false)
  }

  async function remove(id: string) {
    if (confirm('Delete this encounter?')) await deleteEncounter(id)
  }

  function updateCreature(idx: number, patch: Partial<EncounterCreature>) {
    if (!editing) return
    const creatures = editing.creatures.map((c, i) => i === idx ? { ...c, ...patch } : c)
    setEditing({ ...editing, creatures })
  }

  function addCreature() {
    if (!editing) return
    setEditing({ ...editing, creatures: [...editing.creatures, blankCreature()] })
  }

  function removeCreature(idx: number) {
    if (!editing) return
    setEditing({ ...editing, creatures: editing.creatures.filter((_, i) => i !== idx) })
  }

  if (editing) {
    return (
      <div className="space-y-4 animate-slide-up">
        <div className="flex items-center justify-between">
          <p className="section-title mb-0">{creating ? 'New Encounter' : 'Edit Encounter'}</p>
          <button className="text-ash-500 hover:text-ash-300 text-sm" onClick={() => { setEditing(null); setCreating(false) }}>Cancel</button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="label">Encounter Name</label>
            <input className="input" value={editing.name} placeholder="Goblin Ambush" onChange={e => setEditing({ ...editing, name: e.target.value })} />
          </div>
          <div>
            <label className="label">Notes (optional)</label>
            <input className="input" value={editing.description} placeholder="Triggered when players enter the forest…" onChange={e => setEditing({ ...editing, description: e.target.value })} />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="section-title mb-0">Creatures</p>
            <button className="btn-ghost text-xs" onClick={addCreature}>+ Add</button>
          </div>

          {/* Table header */}
          <div className="grid grid-cols-12 gap-1 text-ash-600 text-xs font-display tracking-wider px-1 mb-1">
            <span className="col-span-3">Name</span>
            <span className="col-span-2">Type</span>
            <span className="col-span-1 text-center">HP</span>
            <span className="col-span-1 text-center">AC</span>
            <span className="col-span-2 text-center">Init Bonus</span>
            <span className="col-span-2 text-center">Qty</span>
            <span className="col-span-1" />
          </div>

          <div className="space-y-1.5">
            {editing.creatures.map((c, idx) => (
              <div key={c.id} className="grid grid-cols-12 gap-1 items-center">
                <input className="input col-span-3 text-xs" value={c.name} placeholder="Goblin" onChange={e => updateCreature(idx, { name: e.target.value })} />
                <select className="input col-span-2 text-xs" value={c.type} onChange={e => updateCreature(idx, { type: e.target.value })}>
                  {CREATURE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
                <input className="input col-span-1 text-xs font-mono text-center" type="number" value={c.maxHp} onChange={e => updateCreature(idx, { maxHp: parseInt(e.target.value) || 0 })} />
                <input className="input col-span-1 text-xs font-mono text-center" type="number" value={c.ac} onChange={e => updateCreature(idx, { ac: parseInt(e.target.value) || 0 })} />
                <input className="input col-span-2 text-xs font-mono text-center" type="number" value={c.initiativeBonus} onChange={e => updateCreature(idx, { initiativeBonus: parseInt(e.target.value) || 0 })} />
                <input className="input col-span-2 text-xs font-mono text-center" type="number" min="1" max="20" value={c.quantity} onChange={e => updateCreature(idx, { quantity: parseInt(e.target.value) || 1 })} />
                <button className="col-span-1 text-ash-600 hover:text-crimson-400 text-sm transition-colors text-center" onClick={() => removeCreature(idx)}>✕</button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex gap-2">
          <button className="btn-primary flex-1" onClick={save} disabled={!editing.name || editing.creatures.length === 0}>
            Save Encounter
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="section-title mb-0">Saved Encounters</p>
        <button className="btn-ghost text-xs" onClick={startNew}>+ New Encounter</button>
      </div>

      {encounters.length === 0 ? (
        <div className="card-inner p-6 text-center">
          <p className="text-ash-600 text-sm">No encounters saved yet.</p>
          <p className="text-ash-600 text-xs mt-1">Build encounters ahead of time so you can load them instantly during combat.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {encounters.map(enc => (
            <div key={enc.id} className="card-inner overflow-hidden">
              <button
                className="w-full flex items-center justify-between px-3 py-2.5 hover:bg-obsidian-800/50 transition-colors text-left"
                onClick={() => setExpandedId(expandedId === enc.id ? null : enc.id)}
              >
                <div>
                  <span className="font-display text-sm text-ash-200">{enc.name}</span>
                  <span className="text-ash-600 text-xs ml-2">
                    {enc.creatures.reduce((s, c) => s + c.quantity, 0)} creatures
                  </span>
                </div>
                <div className="flex gap-2 items-center">
                  <button
                    className="text-ash-500 hover:text-ash-200 text-xs transition-colors"
                    onClick={e => { e.stopPropagation(); setEditing(enc); setCreating(false) }}
                  >Edit</button>
                  <button
                    className="text-ash-500 hover:text-crimson-400 text-xs transition-colors"
                    onClick={e => { e.stopPropagation(); remove(enc.id) }}
                  >Delete</button>
                  <span className="text-ash-600 text-xs">{expandedId === enc.id ? '▲' : '▼'}</span>
                </div>
              </button>
              {expandedId === enc.id && (
                <div className="border-t border-obsidian-700 px-3 py-2">
                  {enc.description && <p className="text-ash-500 text-xs mb-2 italic">{enc.description}</p>}
                  <div className="space-y-1">
                    {enc.creatures.map(c => (
                      <div key={c.id} className="flex items-center gap-3 text-xs text-ash-400">
                        <span className="text-ash-300">{c.quantity > 1 ? `${c.quantity}× ` : ''}{c.name}</span>
                        <span className="text-ash-600">{c.type}</span>
                        <span className="font-mono">HP {c.maxHp}</span>
                        <span className="font-mono">AC {c.ac}</span>
                        {c.initiativeBonus !== 0 && <span className="font-mono">Init {c.initiativeBonus >= 0 ? '+' : ''}{c.initiativeBonus}</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
