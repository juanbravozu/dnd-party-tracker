import { useState } from 'react'
import type { Character, CosmereData, CosmereAttrKey, CosmereSkillKey } from '../../../types'
import {
  COSMERE_ATTR_LABELS, COSMERE_ATTR_GROUPS,
  COSMERE_SKILL_LABELS, COSMERE_SKILL_ATTR,
  blankCosmereData, formatModifier,
} from '../../../types'
import { updateCharacter } from '../../../lib/db'

interface Props { character: Character; readonly?: boolean }

// Controlled number input that allows an empty intermediate state while typing.
function NumInput({ value, min = 0, max = 10, className, onCommit }: {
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

export default function CosmereStatsTab({ character, readonly = false }: Props) {
  const cosmere: CosmereData = { ...blankCosmereData(), ...character.cosmere }

  async function updateCosmere(patch: Partial<CosmereData>) {
    if (readonly) return
    await updateCharacter(character.id, { cosmere: { ...cosmere, ...patch } })
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <Expertises cosmere={cosmere} readonly={readonly} onUpdate={updateCosmere} />
      <Attributes cosmere={cosmere} readonly={readonly} onUpdate={updateCosmere} />
      <Skills cosmere={cosmere} readonly={readonly} onUpdate={updateCosmere} />
    </div>
  )
}

function Expertises({ cosmere, readonly, onUpdate }: {
  cosmere: CosmereData; readonly: boolean; onUpdate: (p: Partial<CosmereData>) => void
}) {
  const list = Array.isArray(cosmere.expertises) ? cosmere.expertises : []

  function setAt(idx: number, value: string) {
    onUpdate({ expertises: list.map((e, i) => i === idx ? value : e) })
  }
  function add() {
    onUpdate({ expertises: [...list, ''] })
  }
  function remove(idx: number) {
    onUpdate({ expertises: list.filter((_, i) => i !== idx) })
  }

  return (
    <div className="card-inner p-3">
      <div className="flex items-center justify-between mb-2">
        <p className="section-title mb-0">Expertises</p>
        {!readonly && (
          <button className="btn-ghost text-xs" onClick={add}>+ Add</button>
        )}
      </div>
      {list.length === 0 && (
        <p className="text-ash-600 text-sm text-center py-2">No expertises added yet</p>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
        {list.map((exp, idx) => (
          readonly ? (
            <p key={idx} className="text-ash-200 text-sm bg-obsidian-800/50 rounded px-2 py-1.5">{exp || '—'}</p>
          ) : (
            <div key={idx} className="flex items-center gap-1.5">
              <input
                className="input flex-1"
                value={exp}
                placeholder="e.g. Alethi Culture"
                onChange={e => setAt(idx, e.target.value)}
              />
              <button
                className="text-ash-500 hover:text-crimson-400 text-sm transition-colors flex-shrink-0"
                onClick={() => remove(idx)}
              >✕</button>
            </div>
          )
        ))}
      </div>
    </div>
  )
}

function Attributes({ cosmere, readonly, onUpdate }: {
  cosmere: CosmereData; readonly: boolean; onUpdate: (p: Partial<CosmereData>) => void
}) {
  return (
    <div>
      <p className="section-title">Attributes</p>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {COSMERE_ATTR_GROUPS.map(group => (
          <div key={group.label} className="card-inner p-3">
            <p className="text-ash-500 text-[11px] font-display tracking-widest uppercase mb-2">{group.label}</p>
            <div className="grid grid-cols-2 gap-2">
              {group.attrs.map(key => {
                const score = cosmere.attributes[key]
                return (
                  <div key={key} className="stat-box gap-1">
                    <p className="stat-label text-[10px]">{COSMERE_ATTR_LABELS[key]}</p>
                    {readonly ? (
                      <p className="text-ember-400 font-mono text-2xl font-medium">{score}</p>
                    ) : (
                      <NumInput
                        value={score}
                        min={0} max={10}
                        className="w-12 bg-transparent text-center font-mono text-2xl text-ember-400 border-b border-obsidian-600 focus:border-ember-500 outline-none"
                        onCommit={n => onUpdate({ attributes: { ...cosmere.attributes, [key]: n } })}
                      />
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function Skills({ cosmere, readonly, onUpdate }: {
  cosmere: CosmereData; readonly: boolean; onUpdate: (p: Partial<CosmereData>) => void
}) {
  // Group skills by their linked attribute for a readable layout.
  const byAttr = (Object.keys(COSMERE_ATTR_LABELS) as CosmereAttrKey[]).map(attr => ({
    attr,
    skills: (Object.keys(COSMERE_SKILL_LABELS) as CosmereSkillKey[]).filter(s => COSMERE_SKILL_ATTR[s] === attr),
  }))

  return (
    <div>
      <p className="section-title">Skills</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {byAttr.map(({ attr, skills }) => (
          <div key={attr} className="card-inner p-3">
            <p className="text-ash-500 text-[11px] font-display tracking-widest uppercase mb-2">
              {COSMERE_ATTR_LABELS[attr]}
            </p>
            <div className="space-y-1.5">
              {skills.map(key => {
                const rank = cosmere.skills[key]
                const bonus = cosmere.attributes[attr] + rank
                return (
                  <div key={key} className="flex items-center gap-2">
                    <span className="font-mono text-sm text-ash-200 w-7">{formatModifier(bonus)}</span>
                    <span className="text-ash-400 text-sm flex-1">{COSMERE_SKILL_LABELS[key]}</span>
                    {readonly ? (
                      <span className="font-mono text-xs text-ash-500">rank {rank}</span>
                    ) : (
                      <NumInput
                        value={rank}
                        min={0} max={5}
                        className="w-10 bg-transparent text-center font-mono text-sm text-ash-200 border-b border-obsidian-600 focus:border-ember-500 outline-none"
                        onCommit={n => onUpdate({ skills: { ...cosmere.skills, [key]: n } })}
                      />
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>
      <p className="text-ash-600 text-xs mt-2">Skill bonus = linked attribute + rank.</p>
    </div>
  )
}
