import { useState } from 'react'
import type { Character, Attack } from '../../types'
import { updateCharacter } from '../../lib/db'

interface Props { character: Character; readonly?: boolean }

function genId() { return Math.random().toString(36).slice(2, 9) }

export default function CombatTab({ character, readonly = false }: Props) {
  return (
    <div className="space-y-5 animate-fade-in">
      <div className="grid grid-cols-3 gap-3">
        <QuickStat label="Armor Class" value={character.ac} field="ac" character={character} readonly={readonly} />
        <QuickStat label="Speed" value={character.speed} field="speed" character={character} readonly={readonly} suffix=" ft" />
        <QuickStat label="Initiative" value={character.initiative} field="initiative" character={character} readonly={readonly} signed />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <QuickStat label="Proficiency Bonus" value={character.proficiencyBonus} field="proficiencyBonus" character={character} readonly={readonly} signed />
        <QuickStat label="Passive Perception" value={character.passivePerception} field="passivePerception" character={character} readonly={readonly} />
      </div>

      <HitDice character={character} readonly={readonly} />
      <AttacksPanel character={character} readonly={readonly} />
    </div>
  )
}

function QuickStat({ label, value, field, character, readonly, suffix = '', signed = false }: {
  label: string; value: number; field: keyof Character; character: Character; readonly: boolean; suffix?: string; signed?: boolean
}) {
  async function update(v: string) {
    if (readonly) return
    const n = parseInt(v)
    if (isNaN(n)) return
    await updateCharacter(character.id, { [field]: n } as Partial<Character>)
  }

  return (
    <div className="stat-box py-3">
      <p className="stat-label">{label}</p>
      {readonly ? (
        <p className="stat-value text-2xl mt-1">{signed && value >= 0 ? '+' : ''}{value}{suffix}</p>
      ) : (
        <input
          className="w-16 bg-transparent text-center font-mono text-2xl text-ash-100 border-b border-obsidian-600 focus:border-ember-500 outline-none mt-1"
          type="number"
          value={value}
          onChange={e => update(e.target.value)}
        />
      )}
    </div>
  )
}

function HitDice({ character, readonly }: Props) {
  const { hitDice } = character

  async function useHitDie() {
    if (readonly || hitDice.remaining <= 0) return
    await updateCharacter(character.id, {
      hitDice: { ...hitDice, remaining: hitDice.remaining - 1 },
    })
  }

  async function restoreAll() {
    if (readonly) return
    await updateCharacter(character.id, {
      hitDice: { ...hitDice, remaining: hitDice.total },
    })
  }

  async function updateField(field: 'total' | 'die', value: string) {
    if (readonly) return
    if (field === 'total') {
      const n = parseInt(value)
      if (!isNaN(n)) await updateCharacter(character.id, { hitDice: { ...hitDice, total: n, remaining: Math.min(hitDice.remaining, n) } })
    } else {
      await updateCharacter(character.id, { hitDice: { ...hitDice, die: value } })
    }
  }

  return (
    <div className="card-inner p-4">
      <p className="section-title">Hit Dice</p>
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <span className="font-mono text-3xl text-ash-100">{hitDice.remaining}</span>
          <span className="text-ash-500">/ {hitDice.total}</span>
        </div>
        {readonly ? (
          <span className="text-ash-400 font-mono">{hitDice.die}</span>
        ) : (
          <div className="flex gap-2 items-center">
            <input
              className="w-12 input text-center font-mono"
              type="number"
              value={hitDice.total}
              min={1}
              onChange={e => updateField('total', e.target.value)}
            />
            <select
              className="input w-20 font-mono"
              value={hitDice.die}
              onChange={e => updateField('die', e.target.value)}
            >
              {['d6','d8','d10','d12'].map(d => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
        )}
        {!readonly && (
          <div className="flex gap-2 ml-auto">
            <button className="btn-ghost text-xs" onClick={useHitDie} disabled={hitDice.remaining <= 0}>Use</button>
            <button className="btn-ghost text-xs" onClick={restoreAll}>Rest</button>
          </div>
        )}
      </div>
    </div>
  )
}

function AttacksPanel({ character, readonly }: Props) {
  const [editing, setEditing] = useState<Attack | null>(null)
  const [showForm, setShowForm] = useState(false)

  const blank: Attack = { id: genId(), name: '', bonus: '+0', damage: '1d6', damageType: 'slashing', notes: '' }

  async function save(attack: Attack) {
    const attacks = editing
      ? character.attacks.map(a => a.id === editing.id ? attack : a)
      : [...character.attacks, attack]
    await updateCharacter(character.id, { attacks })
    setEditing(null)
    setShowForm(false)
  }

  async function remove(id: string) {
    await updateCharacter(character.id, { attacks: character.attacks.filter(a => a.id !== id) })
  }

  return (
    <div className="card-inner p-4">
      <div className="flex items-center justify-between mb-3">
        <p className="section-title mb-0">Attacks & Spellcasting</p>
        {!readonly && (
          <button className="btn-ghost text-xs" onClick={() => { setEditing(blank); setShowForm(true) }}>+ Add</button>
        )}
      </div>

      {character.attacks.length === 0 && !showForm && (
        <p className="text-ash-600 text-sm text-center py-4">No attacks added yet</p>
      )}

      <div className="space-y-2">
        {/* Header */}
        {character.attacks.length > 0 && (
          <div className="grid grid-cols-12 gap-2 text-ash-600 text-xs font-display tracking-wider px-1">
            <span className="col-span-4">Name</span>
            <span className="col-span-2 text-center">Bonus</span>
            <span className="col-span-4">Damage</span>
            <span className="col-span-2" />
          </div>
        )}

        {character.attacks.map(attack => (
          <div key={attack.id} className="grid grid-cols-12 gap-2 items-center bg-obsidian-800/50 rounded px-2 py-1.5">
            <span className="col-span-4 text-ash-200 text-sm truncate">{attack.name}</span>
            <span className="col-span-2 text-center font-mono text-sm text-ember-400">{attack.bonus}</span>
            <span className="col-span-4 font-mono text-sm text-ash-300">{attack.damage} {attack.damageType}</span>
            {!readonly && (
              <div className="col-span-2 flex gap-1 justify-end">
                <button
                  className="text-ash-500 hover:text-ash-200 text-xs transition-colors"
                  onClick={() => { setEditing(attack); setShowForm(true) }}
                >Edit</button>
                <button
                  className="text-ash-500 hover:text-crimson-400 text-xs transition-colors"
                  onClick={() => remove(attack.id)}
                >✕</button>
              </div>
            )}
            {attack.notes && (
              <p className="col-span-12 text-ash-500 text-xs pl-1">{attack.notes}</p>
            )}
          </div>
        ))}
      </div>

      {showForm && editing && (
        <AttackForm
          initial={editing}
          onSave={save}
          onCancel={() => { setShowForm(false); setEditing(null) }}
        />
      )}
    </div>
  )
}

function AttackForm({ initial, onSave, onCancel }: {
  initial: Attack; onSave: (a: Attack) => void; onCancel: () => void
}) {
  const [form, setForm] = useState<Attack>(initial)
  const set = (field: keyof Attack, value: string) => setForm(f => ({ ...f, [field]: value }))

  return (
    <div className="mt-3 pt-3 border-t border-obsidian-700 space-y-3 animate-slide-up">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Name</label>
          <input className="input" value={form.name} onChange={e => set('name', e.target.value)} placeholder="Longsword" />
        </div>
        <div>
          <label className="label">Attack Bonus</label>
          <input className="input font-mono" value={form.bonus} onChange={e => set('bonus', e.target.value)} placeholder="+5" />
        </div>
        <div>
          <label className="label">Damage</label>
          <input className="input font-mono" value={form.damage} onChange={e => set('damage', e.target.value)} placeholder="1d8+3" />
        </div>
        <div>
          <label className="label">Damage Type</label>
          <select className="input" value={form.damageType} onChange={e => set('damageType', e.target.value)}>
            {['slashing','piercing','bludgeoning','fire','cold','lightning','acid','poison','psychic','radiant','necrotic','thunder','force'].map(t => (
              <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label className="label">Notes</label>
        <input className="input" value={form.notes} onChange={e => set('notes', e.target.value)} placeholder="Range 20/60, Finesse…" />
      </div>
      <div className="flex gap-2">
        <button className="btn-primary flex-1" onClick={() => onSave(form)} disabled={!form.name}>Save</button>
        <button className="btn-ghost flex-1" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  )
}
