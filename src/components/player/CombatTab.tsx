import type { Character } from '../../types'
import { updateCharacter } from '../../lib/db'
import NumInput from '../shared/NumInput'
import InfoButton from '../shared/InfoButton'

interface Props { character: Character; readonly?: boolean }

export default function CombatTab({ character, readonly = false }: Props) {
  return (
    <div className="space-y-5 animate-fade-in">
      <div className="grid grid-cols-3 gap-3">
        <QuickStat label="Armor Class" value={character.ac} field="ac" character={character} readonly={readonly} />
        <QuickStat label="Speed" value={character.speed} field="speed" character={character} readonly={readonly} suffix=" ft" />
        <QuickStat
          label="Initiative" value={character.initiative} field="initiative" character={character} readonly={readonly} signed
          info={{ title: 'Initiative', message: 'Auto-calculated as your Dexterity modifier. It updates automatically whenever Dexterity changes — edit the value directly to override it (e.g. for the Alert feat).' }}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <QuickStat label="Proficiency Bonus" value={character.proficiencyBonus} field="proficiencyBonus" character={character} readonly={readonly} signed />
        <QuickStat
          label="Passive Perception" value={character.passivePerception} field="passivePerception" character={character} readonly={readonly}
          info={{ title: 'Passive Perception', message: "Auto-calculated as 10 + Wisdom modifier, plus your proficiency bonus if you're proficient in Perception. Updates automatically — edit the value directly to override it." }}
        />
      </div>
      <HitDice character={character} readonly={readonly} />
    </div>
  )
}

function QuickStat({ label, value, field, character, readonly, suffix = '', signed = false, info }: {
  label: string; value: number; field: keyof Character; character: Character; readonly: boolean; suffix?: string; signed?: boolean
  info?: { title: string; message: string }
}) {
  async function update(n: number) {
    if (readonly) return
    await updateCharacter(character.id, { [field]: n } as Partial<Character>)
  }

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
          onCommit={update}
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

  async function updateTotal(n: number) {
    if (readonly) return
    await updateCharacter(character.id, { hitDice: { ...hitDice, total: n, remaining: Math.min(hitDice.remaining, n) } })
  }

  async function updateDie(value: string) {
    if (readonly) return
    await updateCharacter(character.id, { hitDice: { ...hitDice, die: value } })
  }

  return (
    <div className="card-inner p-4">
      <p className="section-title">Hit Dice</p>
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <span className="font-mono text-3xl text-ash-100">{hitDice.remaining}</span>
          <span className="text-ash-400">/ {hitDice.total}</span>
        </div>
        {readonly ? (
          <span className="text-ash-400 font-mono">{hitDice.die}</span>
        ) : (
          <div className="flex gap-2 items-center">
            <NumInput
              className="w-12 input text-center font-mono"
              value={hitDice.total}
              min={1}
              onCommit={updateTotal}
            />
            <select
              className="input w-20 font-mono"
              value={hitDice.die}
              onChange={e => updateDie(e.target.value)}
            >
              {['d4','d6','d8','d10','d12'].map(d => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
        )}
        {!readonly && (
          <div className="flex gap-2 ml-auto">
            <button className="btn-ghost text-xs" onClick={useHitDie} disabled={hitDice.remaining <= 0}>Use</button>
            <button className="btn-ghost text-xs" onClick={restoreAll}>Short/Long Rest</button>
          </div>
        )}
      </div>
    </div>
  )
}
