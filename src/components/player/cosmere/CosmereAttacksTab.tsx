import { useState } from 'react'
import type { Character, CosmereData, Attack } from '../../../types'
import { blankCosmereData } from '../../../types'
import { updateCharacter } from '../../../lib/db'

interface Props { character: Character; readonly?: boolean }

function genId() { return Math.random().toString(36).slice(2, 9) }

function blankAttack(): Attack {
  return { id: genId(), name: '', bonus: '+0', damage: '', damageType: '', notes: '' }
}

export default function CosmereAttacksTab({ character, readonly = false }: Props) {
  const cosmere: CosmereData = { ...blankCosmereData(), ...character.cosmere }
  const attacks = cosmere.attacks ?? []

  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<Attack | null>(null)

  function openNew() { setForm(blankAttack()); setEditingId('__new__') }
  function openEdit(attack: Attack) { setForm({ ...attack }); setEditingId(attack.id) }
  function cancel() { setForm(null); setEditingId(null) }
  function setField(field: keyof Attack, value: string) {
    setForm(f => f ? { ...f, [field]: value } : f)
  }

  async function save() {
    if (!form) return
    const next = editingId === '__new__'
      ? [...attacks, form]
      : attacks.map(a => a.id === editingId ? form : a)
    await updateCharacter(character.id, { cosmere: { ...cosmere, attacks: next } })
    cancel()
  }

  async function remove(id: string) {
    await updateCharacter(character.id, { cosmere: { ...cosmere, attacks: attacks.filter(a => a.id !== id) } })
  }

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="card-inner p-4">
        <div className="flex items-center justify-between mb-3">
          <p className="section-title mb-0">Attacks</p>
          {!readonly && editingId === null && (
            <button className="btn-ghost text-xs" onClick={openNew}>+ Add Attack</button>
          )}
        </div>

        {attacks.length === 0 && editingId === null && (
          <p className="text-ash-600 text-sm text-center py-4">No attacks added yet</p>
        )}

        {attacks.length > 0 && (
          <div className="space-y-2">
            <div className="grid grid-cols-12 gap-2 text-ash-600 text-xs font-display tracking-wider px-1 mb-1">
              <span className="col-span-4">Name</span>
              <span className="col-span-2 text-center">Bonus</span>
              <span className="col-span-4">Damage</span>
              <span className="col-span-2" />
            </div>
            {attacks.map(attack => (
              <div key={attack.id} className="grid grid-cols-12 gap-2 items-center bg-obsidian-800/50 rounded px-2 py-2">
                <span className="col-span-4 text-ash-200 text-sm truncate">{attack.name}</span>
                <span className="col-span-2 text-center font-mono text-sm text-ember-400">{attack.bonus}</span>
                <span className="col-span-4 font-mono text-sm text-ash-300">{attack.damage} {attack.damageType}</span>
                {!readonly && (
                  <div className="col-span-2 flex gap-1 justify-end">
                    <button className="text-ash-500 hover:text-ash-200 text-xs transition-colors" onClick={() => openEdit(attack)}>Edit</button>
                    <button className="text-ash-500 hover:text-crimson-400 text-xs transition-colors" onClick={() => remove(attack.id)}>✕</button>
                  </div>
                )}
                {attack.notes && (
                  <p className="col-span-12 text-ash-500 text-xs pl-1 -mt-1">{attack.notes}</p>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Inline form */}
        {form && editingId !== null && (
          <div className="mt-4 pt-4 border-t border-obsidian-700 space-y-3 animate-slide-up">
            <p className="text-ash-400 text-xs font-display tracking-widest uppercase">
              {editingId === '__new__' ? 'New Attack' : 'Edit Attack'}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Name</label>
                <input className="input" value={form.name} onChange={e => setField('name', e.target.value)} placeholder="Sidesword" autoFocus />
              </div>
              <div>
                <label className="label">Attack Bonus</label>
                <input className="input font-mono" value={form.bonus} onChange={e => setField('bonus', e.target.value)} placeholder="+2" />
              </div>
              <div>
                <label className="label">Dice</label>
                <input className="input font-mono" value={form.damage} onChange={e => setField('damage', e.target.value)} placeholder="1d6+2" />
              </div>
              <div>
                <label className="label">Damage Type</label>
                <input className="input" value={form.damageType} onChange={e => setField('damageType', e.target.value)} placeholder="Impact, Keen…" />
              </div>
            </div>
            <div>
              <label className="label">Notes (optional)</label>
              <input className="input" value={form.notes} onChange={e => setField('notes', e.target.value)} placeholder="Weapon properties, range, expertise…" />
            </div>
            <div className="flex gap-2">
              <button className="btn-primary flex-1" onClick={save} disabled={!form.name}>Save</button>
              <button className="btn-ghost flex-1" onClick={cancel}>Cancel</button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
