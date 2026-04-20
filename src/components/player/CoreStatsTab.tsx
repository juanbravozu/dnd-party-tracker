import { useState, useCallback } from 'react'
import type { Character, AbilityKey, SkillKey } from '../../types'
import { ABILITY_LABELS, SKILL_LABELS, SKILL_ABILITY, abilityModifier, formatModifier } from '../../types'
import { updateCharacter } from '../../lib/db'

interface Props { character: Character; readonly?: boolean }

export default function CoreStatsTab({ character, readonly = false }: Props) {
  return (
    <div className="space-y-6 animate-fade-in">
      <AbilityScores character={character} readonly={readonly} />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <SavingThrows character={character} readonly={readonly} />
        <SkillsPanel character={character} readonly={readonly} />
      </div>
    </div>
  )
}

// Controlled number input that allows an empty intermediate state while typing
function NumInput({ value, min = 1, max = 30, className, onCommit }: {
  value: number
  min?: number
  max?: number
  className?: string
  onCommit: (n: number) => void
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const displayed = draft !== null ? draft : String(value)

  return (
    <input
      className={className}
      type="number"
      inputMode="numeric"
      min={min}
      max={max}
      value={displayed}
      onChange={e => setDraft(e.target.value)}
      onBlur={() => {
        const n = parseInt(draft ?? '')
        setDraft(null)
        if (!isNaN(n)) onCommit(Math.min(max, Math.max(min, n)))
      }}
      onKeyDown={e => {
        if (e.key === 'Enter') {
          const n = parseInt(draft ?? '')
          setDraft(null)
          if (!isNaN(n)) onCommit(Math.min(max, Math.max(min, n)))
          ;(e.target as HTMLInputElement).blur()
        }
      }}
    />
  )
}

function AbilityScores({ character, readonly }: Props) {
  const abilities: AbilityKey[] = ['str', 'dex', 'con', 'int', 'wis', 'cha']

  async function update(key: AbilityKey, val: number) {
    if (readonly) return
    await updateCharacter(character.id, {
      abilityScores: { ...character.abilityScores, [key]: val },
    })
  }

  return (
    <div>
      <p className="section-title">Ability Scores</p>
      <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
        {abilities.map(key => {
          const score = character.abilityScores[key]
          const mod = abilityModifier(score)
          return (
            <div key={key} className="stat-box gap-1">
              <p className="stat-label text-[10px]">{ABILITY_LABELS[key].slice(0, 3).toUpperCase()}</p>
              <p className="text-ember-400 font-mono text-2xl font-medium">{formatModifier(mod)}</p>
              {readonly ? (
                <p className="stat-value text-base">{score}</p>
              ) : (
                <NumInput
                  value={score}
                  min={1} max={30}
                  className="w-12 bg-transparent text-center font-mono text-base text-ash-200 border-b border-obsidian-600 focus:border-ember-500 outline-none"
                  onCommit={n => update(key, n)}
                />
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function SavingThrows({ character, readonly }: Props) {
  const abilities: AbilityKey[] = ['str', 'dex', 'con', 'int', 'wis', 'cha']

  async function toggleProf(key: AbilityKey) {
    if (readonly) return
    await updateCharacter(character.id, {
      savingThrowProficiencies: {
        ...character.savingThrowProficiencies,
        [key]: !character.savingThrowProficiencies[key],
      },
    })
  }

  return (
    <div className="card-inner p-3">
      <p className="section-title">Saving Throws</p>
      <div className="space-y-1.5">
        {abilities.map(key => {
          const prof = character.savingThrowProficiencies[key]
          const mod = abilityModifier(character.abilityScores[key]) + (prof ? character.proficiencyBonus : 0)
          return (
            <div key={key} className="flex items-center gap-2">
              <button
                onClick={() => toggleProf(key)}
                disabled={readonly}
                className={`w-3.5 h-3.5 rounded-full border flex-shrink-0 transition-colors ${
                  prof ? 'bg-ember-500 border-ember-500' : 'border-ash-600 hover:border-ember-400'
                } ${readonly ? 'cursor-default' : 'cursor-pointer'}`}
              />
              <span className="font-mono text-sm text-ash-200 w-7">{formatModifier(mod)}</span>
              <span className="text-ash-400 text-sm">{ABILITY_LABELS[key]}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function SkillsPanel({ character, readonly }: Props) {
  const skills = Object.keys(SKILL_LABELS) as SkillKey[]

  async function toggleSkill(key: SkillKey, field: 'skillProficiencies' | 'skillExpertise') {
    if (readonly) return
    await updateCharacter(character.id, {
      [field]: { ...character[field], [key]: !character[field][key] },
    })
  }

  return (
    <div className="card-inner p-3">
      <p className="section-title">Skills</p>
      <div className="space-y-1">
        {skills.map(key => {
          const abilityKey = SKILL_ABILITY[key]
          const prof = character.skillProficiencies[key]
          const expert = character.skillExpertise[key]
          const bonus = prof ? (expert ? character.proficiencyBonus * 2 : character.proficiencyBonus) : 0
          const mod = abilityModifier(character.abilityScores[abilityKey]) + bonus

          return (
            <div key={key} className="flex items-center gap-1.5">
              <button
                onClick={() => toggleSkill(key, 'skillProficiencies')}
                disabled={readonly}
                className={`w-3 h-3 rounded-full border flex-shrink-0 transition-colors ${
                  prof ? 'bg-ember-500 border-ember-500' : 'border-ash-600 hover:border-ember-400'
                } ${readonly ? 'cursor-default' : 'cursor-pointer'}`}
              />
              <button
                onClick={() => toggleSkill(key, 'skillExpertise')}
                disabled={readonly}
                className={`w-3 h-3 flex-shrink-0 rotate-45 border transition-colors ${
                  expert ? 'bg-arcane-500 border-arcane-500' : 'border-ash-700 hover:border-arcane-400'
                } ${readonly ? 'cursor-default' : 'cursor-pointer'}`}
              />
              <span className="font-mono text-xs text-ash-300 w-6">{formatModifier(mod)}</span>
              <span className="text-ash-400 text-xs flex-1">{SKILL_LABELS[key]}</span>
              <span className="text-ash-600 text-[10px]">{abilityKey.toUpperCase()}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
