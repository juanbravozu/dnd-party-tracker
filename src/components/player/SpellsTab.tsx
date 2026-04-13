import type { Character, AbilityKey } from '../../types'
import { ABILITY_LABELS, formatModifier } from '../../types'
import { updateCharacter } from '../../lib/db'

interface Props { character: Character; readonly?: boolean }

type SlotLevel = `level${1|2|3|4|5|6|7|8|9}`
const SLOT_LEVELS: SlotLevel[] = ['level1','level2','level3','level4','level5','level6','level7','level8','level9']
const LEVEL_LABELS = ['1st','2nd','3rd','4th','5th','6th','7th','8th','9th']

export default function SpellsTab({ character, readonly = false }: Props) {
  const hasSpells = character.spellcastingAbility !== ''

  async function updateSpellField(field: keyof Character, value: unknown) {
    if (readonly) return
    await updateCharacter(character.id, { [field]: value } as Partial<Character>)
  }

  async function toggleSlotUsed(level: SlotLevel, index: number) {
    if (readonly) return
    const slot = character.spellSlots[level]
    const newUsed = index < slot.used ? index : index + 1
    await updateCharacter(character.id, {
      spellSlots: {
        ...character.spellSlots,
        [level]: { ...slot, used: Math.min(slot.max, newUsed) },
      },
    })
  }

  async function updateSlotMax(level: SlotLevel, value: string) {
    if (readonly) return
    const n = parseInt(value) || 0
    const slot = character.spellSlots[level]
    await updateCharacter(character.id, {
      spellSlots: {
        ...character.spellSlots,
        [level]: { max: n, used: Math.min(slot.used, n) },
      },
    })
  }

  async function restoreAllSlots() {
    if (readonly) return
    const reset = { ...character.spellSlots }
    SLOT_LEVELS.forEach(l => { reset[l] = { ...reset[l], used: 0 } })
    await updateCharacter(character.id, { spellSlots: reset })
  }

  const abilities: AbilityKey[] = ['str','dex','con','int','wis','cha']

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Spellcasting header */}
      <div className="card-inner p-4">
        <div className="flex items-center justify-between mb-3">
          <p className="section-title mb-0">Spellcasting</p>
          {!readonly && (
            <button className="btn-ghost text-xs" onClick={restoreAllSlots}>Long Rest (Restore All)</button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="label">Ability</label>
            {readonly ? (
              <p className="text-ash-200 text-sm">{character.spellcastingAbility ? ABILITY_LABELS[character.spellcastingAbility] : '—'}</p>
            ) : (
              <select
                className="input"
                value={character.spellcastingAbility}
                onChange={e => updateSpellField('spellcastingAbility', e.target.value as AbilityKey | '')}
              >
                <option value="">None</option>
                {abilities.map(a => <option key={a} value={a}>{ABILITY_LABELS[a]}</option>)}
              </select>
            )}
          </div>
          <div className="stat-box">
            <p className="stat-label">Save DC</p>
            {readonly ? (
              <p className="stat-value">{character.spellSaveDC || '—'}</p>
            ) : (
              <input
                className="w-14 bg-transparent text-center font-mono text-xl text-ash-100 border-b border-obsidian-600 focus:border-ember-500 outline-none"
                type="number" value={character.spellSaveDC}
                onChange={e => updateSpellField('spellSaveDC', parseInt(e.target.value) || 0)}
              />
            )}
          </div>
          <div className="stat-box">
            <p className="stat-label">Attack</p>
            {readonly ? (
              <p className="stat-value">{formatModifier(character.spellAttackBonus)}</p>
            ) : (
              <input
                className="w-14 bg-transparent text-center font-mono text-xl text-ash-100 border-b border-obsidian-600 focus:border-ember-500 outline-none"
                type="number" value={character.spellAttackBonus}
                onChange={e => updateSpellField('spellAttackBonus', parseInt(e.target.value) || 0)}
              />
            )}
          </div>
        </div>
      </div>

      {/* Spell Slots */}
      <div className="card-inner p-4">
        <p className="section-title">Spell Slots</p>
        <div className="space-y-3">
          {SLOT_LEVELS.map((level, i) => {
            const slot = character.spellSlots[level]
            if (readonly && slot.max === 0) return null
            return (
              <div key={level} className="flex items-center gap-3">
                <span className="text-ash-500 text-xs font-display w-7 flex-shrink-0">{LEVEL_LABELS[i]}</span>
                {/* Slot pips */}
                <div className="flex gap-1.5 flex-1">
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
                    <span className="text-ash-600 text-xs self-center">No slots</span>
                  )}
                </div>
                {!readonly && (
                  <input
                    className="w-14 input text-center font-mono text-sm"
                    type="number" min={0} max={9}
                    value={slot.max}
                    onChange={e => updateSlotMax(level, e.target.value)}
                    placeholder="Max"
                  />
                )}
                {slot.max > 0 && (
                  <span className="text-ash-500 text-xs w-12 text-right flex-shrink-0">
                    {slot.max - slot.used}/{slot.max}
                  </span>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
