import type { Character, CosmereData } from '../../../types'
import { blankCosmereData } from '../../../types'
import { updateCharacter } from '../../../lib/db'

interface Props { character: Character; readonly?: boolean }

export default function CosmereCombatTab({ character, readonly = false }: Props) {
  const cosmere: CosmereData = { ...blankCosmereData(), ...character.cosmere }

  async function updateCosmere(patch: Partial<CosmereData>) {
    if (readonly) return
    await updateCharacter(character.id, { cosmere: { ...cosmere, ...patch } })
  }

  // Physical Defense and Movement are stored on the shared Character fields so the DM's
  // combat tools read them directly.
  async function updateField(field: 'ac' | 'speed' | 'initiative', value: number) {
    if (readonly) return
    await updateCharacter(character.id, { [field]: value } as Partial<Character>)
  }

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Defenses */}
      <div>
        <p className="section-title">Defenses</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <PlainStat label="Physical Def" value={character.ac} readonly={readonly} onCommit={v => updateField('ac', v)} />
          <PlainStat label="Cognitive Def" value={cosmere.cognitiveDefense} readonly={readonly} onCommit={v => updateCosmere({ cognitiveDefense: v })} />
          <PlainStat label="Spiritual Def" value={cosmere.spiritualDefense} readonly={readonly} onCommit={v => updateCosmere({ spiritualDefense: v })} />
          <PlainStat label="Deflect" value={cosmere.deflect} readonly={readonly} onCommit={v => updateCosmere({ deflect: v })} />
        </div>
      </div>

      {/* Movement / Senses / Initiative / Recovery */}
      <div>
        <p className="section-title">Combat</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <PlainStat label="Movement" value={character.speed} suffix=" ft" readonly={readonly} onCommit={v => updateField('speed', v)} />
          <PlainStat label="Senses" value={cosmere.senses} suffix=" ft" readonly={readonly} onCommit={v => updateCosmere({ senses: v })} />
          <PlainStat label="Initiative" value={character.initiative} signed readonly={readonly} onCommit={v => updateField('initiative', v)} />
          <RecoveryDie value={cosmere.recoveryDie} readonly={readonly} onChange={v => updateCosmere({ recoveryDie: v })} />
        </div>
      </div>

      {/* Resource pools */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <ResourcePool
          label="Focus" color="text-ember-400"
          pool={cosmere.focus} readonly={readonly}
          onChange={p => updateCosmere({ focus: p })}
        />
        <ResourcePool
          label="Investiture" color="text-arcane-400"
          pool={cosmere.investiture} readonly={readonly}
          onChange={p => updateCosmere({ investiture: p })}
        />
      </div>
    </div>
  )
}

function PlainStat({ label, value, suffix = '', signed = false, readonly, onCommit }: {
  label: string; value: number; suffix?: string; signed?: boolean; readonly: boolean; onCommit: (v: number) => void
}) {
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
          onChange={e => {
            const n = parseInt(e.target.value)
            if (!isNaN(n)) onCommit(n)
          }}
        />
      )}
    </div>
  )
}

function RecoveryDie({ value, readonly, onChange }: {
  value: string; readonly: boolean; onChange: (v: string) => void
}) {
  return (
    <div className="stat-box py-3">
      <p className="stat-label">Recovery Die</p>
      {readonly ? (
        <p className="stat-value text-2xl mt-1 font-mono">{value}</p>
      ) : (
        <select
          className="input w-20 font-mono mt-1"
          value={value}
          onChange={e => onChange(e.target.value)}
        >
          {['d4', 'd6', 'd8', 'd10', 'd12'].map(d => <option key={d} value={d}>{d}</option>)}
        </select>
      )}
    </div>
  )
}

function ResourcePool({ label, color, pool, readonly, onChange }: {
  label: string; color: string; pool: { current: number; max: number }; readonly: boolean
  onChange: (p: { current: number; max: number }) => void
}) {
  function commit(field: 'current' | 'max', raw: string) {
    const n = parseInt(raw)
    if (isNaN(n)) return
    const next = { ...pool, [field]: Math.max(0, n) }
    if (field === 'max') next.current = Math.min(next.current, next.max)
    onChange(next)
  }

  return (
    <div className="card-inner p-4">
      <p className="section-title">{label}</p>
      <div className="flex items-center gap-3">
        {readonly ? (
          <span className={`font-mono text-3xl ${color}`}>{pool.current}<span className="text-ash-500 text-lg"> / {pool.max}</span></span>
        ) : (
          <div className="flex items-center gap-2">
            <input
              className="w-14 input text-center font-mono text-2xl"
              type="number" min={0}
              value={pool.current}
              onChange={e => commit('current', e.target.value)}
            />
            <span className="text-ash-500">/</span>
            <input
              className="w-14 input text-center font-mono text-2xl"
              type="number" min={0}
              value={pool.max}
              onChange={e => commit('max', e.target.value)}
            />
          </div>
        )}
        {!readonly && (
          <div className="flex gap-2 ml-auto">
            <button
              className="btn-ghost text-xs"
              onClick={() => onChange({ ...pool, current: Math.max(0, pool.current - 1) })}
              disabled={pool.current <= 0}
            >−</button>
            <button
              className="btn-ghost text-xs"
              onClick={() => onChange({ ...pool, current: Math.min(pool.max, pool.current + 1) })}
              disabled={pool.current >= pool.max}
            >+</button>
          </div>
        )}
      </div>
    </div>
  )
}
