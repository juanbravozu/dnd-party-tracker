import { useState } from 'react'
import type { Character, AbilityKey, Spell, SpellSchool } from '../../types'
import { ABILITY_LABELS, formatModifier } from '../../types'
import { updateCharacter } from '../../lib/db'
import NumInput from '../shared/NumInput'
import InfoButton from '../shared/InfoButton'

interface Props { character: Character; readonly?: boolean }

type SlotLevel = `level${1|2|3|4|5|6|7|8|9}`
const SLOT_LEVELS: SlotLevel[] = ['level1','level2','level3','level4','level5','level6','level7','level8','level9']
const LEVEL_LABELS = ['1st','2nd','3rd','4th','5th','6th','7th','8th','9th']

const SCHOOLS: SpellSchool[] = [
  'abjuration','conjuration','divination','enchantment',
  'evocation','illusion','necromancy','transmutation',
]

const CASTING_TIMES = ['1 action','1 bonus action','1 reaction','1 minute','10 minutes','1 hour']
const DURATIONS = ['Instantaneous','1 round','1 minute','10 minutes','1 hour','8 hours','24 hours','Until dispelled','Concentration, up to 1 round','Concentration, up to 1 minute','Concentration, up to 10 minutes','Concentration, up to 1 hour']

function genId() { return Math.random().toString(36).slice(2, 9) }

function blankSpell(): Spell {
  return {
    id: genId(), name: '', level: 1, school: 'evocation',
    castingTime: '1 action', range: '60 ft', components: 'V, S',
    duration: 'Instantaneous', description: '', damage: '',
    saveType: '', ritual: false, concentration: false, prepared: true,
  }
}

export default function SpellsTab({ character, readonly = false }: Props) {
  return (
    <div className="space-y-5 animate-fade-in">
      <SpellcastingHeader character={character} readonly={readonly} />
      <SpellSlots character={character} readonly={readonly} />
      <SpellList character={character} readonly={readonly} />
    </div>
  )
}

function SpellcastingHeader({ character, readonly }: Props) {
  const abilities: AbilityKey[] = ['str','dex','con','int','wis','cha']

  async function update(field: keyof Character, value: unknown) {
    if (readonly) return
    await updateCharacter(character.id, { [field]: value } as Partial<Character>)
  }

  return (
    <div className="card-inner p-4">
      <p className="section-title">Spellcasting</p>
      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="label">Ability</label>
          {readonly ? (
            <p className="text-ash-200 text-sm">{character.spellcastingAbility ? ABILITY_LABELS[character.spellcastingAbility] : '—'}</p>
          ) : (
            <select
              className="input"
              value={character.spellcastingAbility}
              onChange={e => update('spellcastingAbility', e.target.value as AbilityKey | '')}
            >
              <option value="">None</option>
              {abilities.map(a => <option key={a} value={a}>{ABILITY_LABELS[a]}</option>)}
            </select>
          )}
        </div>
        <div className="stat-box relative">
          <InfoButton title="Spell Save DC" message="Auto-calculated as 8 + proficiency bonus + your spellcasting ability modifier (once a spellcasting ability is set). Updates automatically — edit the value directly to override it." />
          <p className="stat-label">Save DC</p>
          {readonly ? (
            <p className="stat-value">{character.spellSaveDC || '—'}</p>
          ) : (
            <NumInput
              className="w-14 bg-transparent text-center font-mono text-xl text-ash-100 border-b border-obsidian-600 focus:border-ember-500 outline-none"
              value={character.spellSaveDC}
              onCommit={n => update('spellSaveDC', n)}
            />
          )}
        </div>
        <div className="stat-box relative">
          <InfoButton title="Spell Attack Bonus" message="Auto-calculated as proficiency bonus + your spellcasting ability modifier (once a spellcasting ability is set). Updates automatically — edit the value directly to override it." />
          <p className="stat-label">Spell Attack</p>
          {readonly ? (
            <p className="stat-value">{formatModifier(character.spellAttackBonus)}</p>
          ) : (
            <NumInput
              className="w-14 bg-transparent text-center font-mono text-xl text-ash-100 border-b border-obsidian-600 focus:border-ember-500 outline-none"
              value={character.spellAttackBonus}
              onCommit={n => update('spellAttackBonus', n)}
            />
          )}
        </div>
      </div>
    </div>
  )
}

function SpellSlots({ character, readonly }: Props) {
  async function toggleSlotUsed(level: SlotLevel, index: number) {
    if (readonly) return
    const slot = character.spellSlots[level]
    const newUsed = index < slot.used ? index : index + 1
    await updateCharacter(character.id, {
      spellSlots: { ...character.spellSlots, [level]: { ...slot, used: Math.min(slot.max, newUsed) } },
    })
  }

  async function updateSlotMax(level: SlotLevel, n: number) {
    if (readonly) return
    const slot = character.spellSlots[level]
    await updateCharacter(character.id, {
      spellSlots: { ...character.spellSlots, [level]: { max: n, used: Math.min(slot.used, n) } },
    })
  }

  async function restoreAll() {
    if (readonly) return
    const reset = { ...character.spellSlots }
    SLOT_LEVELS.forEach(l => { reset[l] = { ...reset[l], used: 0 } })
    await updateCharacter(character.id, { spellSlots: reset })
  }

  const hasAnySlots = SLOT_LEVELS.some(l => character.spellSlots[l].max > 0)

  return (
    <div className="card-inner p-4">
      <div className="flex items-center justify-between mb-3">
        <p className="section-title mb-0">Spell Slots</p>
        {!readonly && hasAnySlots && (
          <button className="btn-ghost text-xs" onClick={restoreAll}>Long Rest (Restore All)</button>
        )}
      </div>
      <div className="space-y-2.5">
        {SLOT_LEVELS.map((level, i) => {
          const slot = character.spellSlots[level]
          if (readonly && slot.max === 0) return null
          return (
            <div key={level} className="flex items-center gap-3">
              <span className="text-ash-400 text-xs font-display w-7 flex-shrink-0">{LEVEL_LABELS[i]}</span>
              <div className="flex gap-1.5 flex-1 flex-wrap">
                {Array.from({ length: slot.max }).map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => toggleSlotUsed(level, idx)}
                    disabled={readonly}
                    className={`w-6 h-6 rounded border-2 transition-all ${
                      idx < slot.used
                        ? 'bg-obsidian-700 border-obsidian-600'
                        : 'bg-arcane-500/20 border-arcane-500 hover:bg-arcane-500/40'
                    } ${readonly ? 'cursor-default' : 'cursor-pointer'}`}
                  />
                ))}
                {slot.max === 0 && !readonly && (
                  <span className="text-ash-400 text-xs self-center">—</span>
                )}
              </div>
              {!readonly && (
                <NumInput
                  className="w-12 input text-center font-mono text-sm"
                  min={0} max={9}
                  value={slot.max}
                  onCommit={n => updateSlotMax(level, n)}
                  title="Max 9 slots"
                />
              )}
              {slot.max > 0 && (
                <span className="text-ash-400 text-xs w-12 text-right flex-shrink-0">
                  {slot.max - slot.used}/{slot.max}
                </span>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function SpellList({ character, readonly }: Props) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<Spell | null>(null)
  const [filterLevel, setFilterLevel] = useState<number | 'all'>('all')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const spells = character.spells ?? []

  function openNew() {
    const s = blankSpell()
    setForm(s)
    setEditingId('__new__')
  }

  function openEdit(spell: Spell) {
    setForm({ ...spell })
    setEditingId(spell.id)
  }

  function cancel() {
    setForm(null)
    setEditingId(null)
  }

  function setField<K extends keyof Spell>(field: K, value: Spell[K]) {
    setForm(f => f ? { ...f, [field]: value } : f)
  }

  async function save() {
    if (!form) return
    let updated: Spell[]
    if (editingId === '__new__') {
      updated = [...spells, form]
    } else {
      updated = spells.map(s => s.id === editingId ? form : s)
    }
    await updateCharacter(character.id, { spells: updated })
    cancel()
  }

  async function remove(id: string) {
    await updateCharacter(character.id, { spells: spells.filter(s => s.id !== id) })
  }

  async function togglePrepared(id: string) {
    if (readonly) return
    const updated = spells.map(s => s.id === id ? { ...s, prepared: !s.prepared } : s)
    await updateCharacter(character.id, { spells: updated })
  }

  // Group spells by level
  const levels = [0,1,2,3,4,5,6,7,8,9]
  const filtered = filterLevel === 'all' ? spells : spells.filter(s => s.level === filterLevel)
  const grouped = levels.reduce<Record<number, Spell[]>>((acc, l) => {
    const group = filtered.filter(s => s.level === l)
    if (group.length > 0) acc[l] = group
    return acc
  }, {})

  const schoolColors: Record<SpellSchool, string> = {
    abjuration: 'text-jade-400', conjuration: 'text-arcane-400', divination: 'text-amber-400',
    enchantment: 'text-arcane-300', evocation: 'text-ember-400', illusion: 'text-arcane-400',
    necromancy: 'text-crimson-400', transmutation: 'text-jade-500',
  }

  return (
    <div className="card-inner p-4">
      <div className="flex items-center justify-between mb-3">
        <p className="section-title mb-0">Spell List</p>
        {!readonly && editingId === null && (
          <button className="btn-ghost text-xs" onClick={openNew}>+ Add Spell</button>
        )}
      </div>

      {/* Level filter */}
      {spells.length > 0 && (
        <div className="flex gap-1.5 flex-wrap mb-3">
          <button
            onClick={() => setFilterLevel('all')}
            className={`text-xs px-2 py-0.5 rounded transition-colors ${filterLevel === 'all' ? 'bg-ember-500 text-white' : 'bg-obsidian-700 text-ash-400 hover:text-ash-200'}`}
          >All</button>
          <button
            onClick={() => setFilterLevel(0)}
            className={`text-xs px-2 py-0.5 rounded transition-colors ${filterLevel === 0 ? 'bg-ember-500 text-white' : 'bg-obsidian-700 text-ash-400 hover:text-ash-200'}`}
          >Cantrips</button>
          {[1,2,3,4,5,6,7,8,9].map(l => (
            spells.some(s => s.level === l) ? (
              <button
                key={l}
                onClick={() => setFilterLevel(l)}
                className={`text-xs px-2 py-0.5 rounded transition-colors ${filterLevel === l ? 'bg-ember-500 text-white' : 'bg-obsidian-700 text-ash-400 hover:text-ash-200'}`}
              >{l}</button>
            ) : null
          ))}
        </div>
      )}

      {spells.length === 0 && editingId === null && (
        <p className="text-ash-400 text-sm text-center py-4">No spells added yet</p>
      )}

      {/* Grouped spell list */}
      <div className="space-y-4">
        {Object.entries(grouped).map(([lvl, group]) => (
          <div key={lvl}>
            <p className="text-ash-400 text-xs font-display tracking-widest uppercase mb-1.5">
              {lvl === '0' ? 'Cantrips' : `${LEVEL_LABELS[parseInt(lvl)-1]} Level`}
            </p>
            <div className="space-y-1">
              {group.map(spell => (
                <div key={spell.id} className="border border-obsidian-700 rounded overflow-hidden">
                  <div className="flex items-center gap-2 px-3 py-2 hover:bg-obsidian-800/40 transition-colors">
                    {/* Prepared toggle */}
                    {!readonly && spell.level > 0 && (
                      <button
                        onClick={() => togglePrepared(spell.id)}
                        title={spell.prepared ? 'Prepared (click to unprepare)' : 'Unprepared (click to prepare)'}
                        className={`w-3 h-3 rounded-full border-2 flex-shrink-0 transition-colors ${spell.prepared ? 'bg-arcane-500 border-arcane-500' : 'border-ash-600 hover:border-arcane-400'}`}
                      />
                    )}
                    {(readonly || spell.level === 0) && <span className="w-3 flex-shrink-0" />}

                    {/* Name + badges */}
                    <button
                      className="flex-1 text-left"
                      onClick={() => setExpandedId(expandedId === spell.id ? null : spell.id)}
                    >
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-sm font-display ${!spell.prepared && spell.level > 0 ? 'text-ash-400' : 'text-ash-200'}`}>
                          {spell.name}
                        </span>
                        <span className={`text-[10px] font-display tracking-wide ${schoolColors[spell.school]}`}>
                          {spell.school}
                        </span>
                        {spell.ritual && <span className="text-[10px] text-amber-500 border border-amber-600/40 px-1 rounded">ritual</span>}
                        {spell.concentration && <span className="text-[10px] text-arcane-400 border border-arcane-500/40 px-1 rounded">conc.</span>}
                      </div>
                      <div className="flex gap-3 mt-0.5 text-ash-400 text-xs">
                        <span>{spell.castingTime}</span>
                        <span>{spell.range}</span>
                        <span>{spell.duration}</span>
                      </div>
                    </button>

                    {!readonly && (
                      <div className="flex gap-1 flex-shrink-0">
                        <button className="text-ash-400 hover:text-ash-300 text-xs transition-colors" onClick={() => openEdit(spell)}>Edit</button>
                        <button className="text-ash-400 hover:text-crimson-400 text-xs transition-colors" onClick={() => remove(spell.id)}>✕</button>
                      </div>
                    )}
                  </div>

                  {/* Expanded description */}
                  {expandedId === spell.id && (
                    <div className="px-3 pb-3 border-t border-obsidian-700 pt-2 space-y-1.5">
                      <p className="text-ash-400 text-xs"><span className="text-ash-400">Components:</span> {spell.components}</p>
                      {spell.damage && <p className="text-ash-400 text-xs"><span className="text-ash-400">Damage:</span> <span className="font-mono text-ember-400">{spell.damage}</span>{spell.saveType && <span className="text-ash-400"> · {spell.saveType} save</span>}</p>}
                      <p className="text-ash-400 text-sm leading-relaxed whitespace-pre-wrap">{spell.description}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Spell form */}
      {form && editingId !== null && (
        <div className="mt-4 pt-4 border-t border-obsidian-700 space-y-3 animate-slide-up">
          <p className="text-ash-400 text-xs font-display tracking-widest uppercase">
            {editingId === '__new__' ? 'New Spell' : 'Edit Spell'}
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="label">Spell Name</label>
              <input className="input" value={form.name} onChange={e => setField('name', e.target.value)} placeholder="Fireball" autoFocus />
            </div>
            <div>
              <label className="label">Level</label>
              <select className="input" value={form.level} onChange={e => setField('level', parseInt(e.target.value))}>
                <option value={0}>Cantrip</option>
                {[1,2,3,4,5,6,7,8,9].map(l => <option key={l} value={l}>{LEVEL_LABELS[l-1]}</option>)}
              </select>
            </div>
            <div>
              <label className="label">School</label>
              <select className="input" value={form.school} onChange={e => setField('school', e.target.value as SpellSchool)}>
                {SCHOOLS.map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Casting Time</label>
              <input className="input" list="casting-times" value={form.castingTime} onChange={e => setField('castingTime', e.target.value)} placeholder="1 action" />
              <datalist id="casting-times">{CASTING_TIMES.map(t => <option key={t} value={t} />)}</datalist>
            </div>
            <div>
              <label className="label">Range</label>
              <input className="input" value={form.range} onChange={e => setField('range', e.target.value)} placeholder="60 ft" />
            </div>
            <div>
              <label className="label">Duration</label>
              <input className="input" list="durations" value={form.duration} onChange={e => setField('duration', e.target.value)} placeholder="Instantaneous" />
              <datalist id="durations">{DURATIONS.map(d => <option key={d} value={d} />)}</datalist>
            </div>
            <div>
              <label className="label">Components</label>
              <input className="input" value={form.components} onChange={e => setField('components', e.target.value)} placeholder="V, S, M (bat fur)" />
            </div>
            <div>
              <label className="label">Damage (optional)</label>
              <input className="input font-mono" value={form.damage} onChange={e => setField('damage', e.target.value)} placeholder="8d6 fire" />
            </div>
            <div>
              <label className="label">Save Type (optional)</label>
              <select className="input" value={form.saveType} onChange={e => setField('saveType', e.target.value)}>
                <option value="">None</option>
                {['STR','DEX','CON','INT','WIS','CHA'].map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>
          <div className="flex gap-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.ritual} onChange={e => setField('ritual', e.target.checked)} className="accent-ember-500" />
              <span className="text-ash-400 text-sm">Ritual</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.concentration} onChange={e => setField('concentration', e.target.checked)} className="accent-ember-500" />
              <span className="text-ash-400 text-sm">Concentration</span>
            </label>
            {form.level > 0 && (
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.prepared} onChange={e => setField('prepared', e.target.checked)} className="accent-arcane-500" />
                <span className="text-ash-400 text-sm">Prepared</span>
              </label>
            )}
          </div>
          <div>
            <label className="label">Description</label>
            <textarea
              className="input resize-none h-28 text-sm font-body leading-relaxed"
              value={form.description}
              onChange={e => setField('description', e.target.value)}
              placeholder="Describe the spell effect…"
            />
          </div>
          <div className="flex gap-2">
            <button className="btn-primary flex-1" onClick={save} disabled={!form.name}>Save Spell</button>
            <button className="btn-ghost flex-1" onClick={cancel}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  )
}
