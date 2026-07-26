import type { Character, CosmereData } from '../../../types'
import { blankCosmereData } from '../../../types'
import { updateCharacter } from '../../../lib/db'
import NumInput from '../../shared/NumInput'
import InfoButton from '../../shared/InfoButton'

interface Props { character: Character; readonly?: boolean }

export default function CosmereCombatTab({ character, readonly = false }: Props) {
  const cosmere: CosmereData = { ...blankCosmereData(), ...character.cosmere }

  async function updateCosmere(patch: Partial<CosmereData>) {
    if (readonly) return
    await updateCharacter(character.id, { cosmere: { ...cosmere, ...patch } })
  }

  // Physical Defense and Movement are stored on the shared Character fields so the DM's
  // combat tools read them directly.
  async function updateField(field: 'ac' | 'speed', value: number) {
    if (readonly) return
    await updateCharacter(character.id, { [field]: value } as Partial<Character>)
  }

  function updateCarryCapacity(field: 'lift' | 'carry', value: number) {
    if (readonly) return
    updateCosmere({ carryCapacity: { ...cosmere.carryCapacity, [field]: value } })
  }

  const carryCapacityInfo = 'Carry capacity is based on your Strength attribute (not auto-calculated — set these manually):\n\n'
    + 'STR 0 → Lift 45kg / Carry 22.5kg\n'
    + 'STR 1–2 → Lift 90kg / Carry 45kg\n'
    + 'STR 3–4 → Lift 225kg / Carry 112.5kg\n'
    + 'STR 5–6 → Lift 450kg / Carry 225kg\n'
    + 'STR 7–8 → Lift 2250kg / Carry 1125kg\n'
    + 'STR 9+ → Lift 4500kg / Carry 2250kg'

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Defenses */}
      <div>
        <p className="section-title">Defenses</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <PlainStat
            label="Physical Def" value={character.ac} readonly={readonly} onCommit={v => updateField('ac', v)}
            info={{ title: 'Physical Defense', message: 'Auto-calculated as 10 + Strength + Speed. Updates automatically when either attribute changes — edit the value directly to override it.' }}
          />
          <PlainStat
            label="Cognitive Def" value={cosmere.cognitiveDefense} readonly={readonly} onCommit={v => updateCosmere({ cognitiveDefense: v })}
            info={{ title: 'Cognitive Defense', message: 'Auto-calculated as 10 + Intellect + Willpower. Updates automatically when either attribute changes — edit the value directly to override it.' }}
          />
          <PlainStat
            label="Spiritual Def" value={cosmere.spiritualDefense} readonly={readonly} onCommit={v => updateCosmere({ spiritualDefense: v })}
            info={{ title: 'Spiritual Defense', message: 'Auto-calculated as 10 + Awareness + Presence. Updates automatically when either attribute changes — edit the value directly to override it.' }}
          />
          <PlainStat
            label="Deflect" value={cosmere.deflect} readonly={readonly} onCommit={v => updateCosmere({ deflect: v })}
            info={{ title: 'Deflect', message: 'Not calculated from a stat — this comes from your equipped armor or shield. Set it manually based on your gear.' }}
          />
        </div>
      </div>

      {/* Movement / Senses / Carry Capacity / Recovery */}
      <div>
        <p className="section-title">Combat</p>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <PlainStat label="Movement" value={character.speed} suffix=" ft" readonly={readonly} onCommit={v => updateField('speed', v)} />
          <PlainStat label="Senses" value={cosmere.senses} suffix=" ft" readonly={readonly} onCommit={v => updateCosmere({ senses: v })} />
          <CarryStat
            label="Lift Capacity" value={cosmere.carryCapacity.lift} readonly={readonly}
            onCommit={v => updateCarryCapacity('lift', v)}
            info={{ title: 'Carry Capacity', message: carryCapacityInfo }}
          />
          <CarryStat
            label="Carry Capacity" value={cosmere.carryCapacity.carry} readonly={readonly}
            onCommit={v => updateCarryCapacity('carry', v)}
            info={{ title: 'Carry Capacity', message: carryCapacityInfo }}
          />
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

function PlainStat({ label, value, suffix = '', signed = false, readonly, onCommit, info }: {
  label: string; value: number; suffix?: string; signed?: boolean; readonly: boolean; onCommit: (v: number) => void
  info?: { title: string; message: string }
}) {
  return (
    <div className="stat-box relative py-3">
      {info && <InfoButton title={info.title} message={info.message} />}
      <p className="stat-label">{label}</p>
      {readonly ? (
        <p className="stat-value text-2xl mt-1">{signed && value >= 0 ? '+' : ''}{value}{suffix}</p>
      ) : (
        <NumInput
          className="w-16 bg-transparent text-center font-mono text-2xl text-ash-100 border-b border-obsidian-600 focus:border-ember-500 outline-none mt-1"
          value={value}
          onCommit={onCommit}
        />
      )}
    </div>
  )
}

// Carry capacity supports fractional kg values (e.g. 22.5) — NumInput commits via
// parseInt, which would truncate those, so this uses a plain number input + parseFloat
// (same approach as InventoryList's item weight/value fields).
function CarryStat({ label, value, readonly, onCommit, info }: {
  label: string; value: number; readonly: boolean; onCommit: (v: number) => void
  info?: { title: string; message: string }
}) {
  return (
    <div className="stat-box relative py-3">
      {info && <InfoButton title={info.title} message={info.message} />}
      <p className="stat-label">{label}</p>
      {readonly ? (
        <p className="stat-value text-2xl mt-1">{value}kg</p>
      ) : (
        <input
          type="number" min={0} step="0.1"
          className="w-20 bg-transparent text-center font-mono text-2xl text-ash-100 border-b border-obsidian-600 focus:border-ember-500 outline-none mt-1"
          value={value}
          onChange={e => onCommit(parseFloat(e.target.value) || 0)}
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
  function commit(field: 'current' | 'max', n: number) {
    const next = { ...pool, [field]: Math.max(0, n) }
    if (field === 'max') next.current = Math.min(next.current, next.max)
    onChange(next)
  }

  return (
    <div className="card-inner p-4">
      <p className="section-title">{label}</p>
      <div className="flex items-center gap-3">
        {readonly ? (
          <span className={`font-mono text-3xl ${color}`}>{pool.current}<span className="text-ash-400 text-lg"> / {pool.max}</span></span>
        ) : (
          <div className="flex items-center gap-2">
            <NumInput
              className="w-14 input text-center font-mono text-2xl"
              min={0}
              value={pool.current}
              onCommit={n => commit('current', n)}
            />
            <span className="text-ash-400">/</span>
            <NumInput
              className="w-14 input text-center font-mono text-2xl"
              min={0}
              value={pool.max}
              onCommit={n => commit('max', n)}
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
