import { useState } from 'react'
import type { Character } from '../../types'
import { updateCharacter } from '../../lib/db'

interface Props {
  character: Character
}

export default function HpAdjuster({ character }: Props) {
  const [delta, setDelta] = useState('')
  const [mode, setMode] = useState<'damage' | 'heal'>('damage')
  const [busy, setBusy] = useState(false)

  const { hp } = character

  async function apply() {
    const n = parseInt(delta)
    if (!n || n <= 0) return
    setBusy(true)

    let newCurrent = hp.current
    let newTemp = hp.temp

    if (mode === 'damage') {
      // Temp HP absorbs damage first
      if (newTemp > 0) {
        const absorbed = Math.min(newTemp, n)
        newTemp -= absorbed
        newCurrent -= (n - absorbed)
      } else {
        newCurrent -= n
      }
      newCurrent = Math.max(0, newCurrent)
    } else {
      newCurrent = Math.min(hp.max, hp.current + n)
    }

    await updateCharacter(character.id, {
      hp: { current: newCurrent, max: hp.max, temp: newTemp },
      // Reset death saves on healing from 0
      ...(mode === 'heal' && hp.current === 0
        ? { deathSaves: { successes: 0, failures: 0 } }
        : {}),
    })
    setDelta('')
    setBusy(false)
  }

  async function setTemp() {
    const n = parseInt(delta)
    if (!n || n <= 0) return
    setBusy(true)
    // Temp HP doesn't stack — take the higher value
    await updateCharacter(character.id, {
      hp: { ...hp, temp: Math.max(hp.temp, n) },
    })
    setDelta('')
    setBusy(false)
  }

  const pct = hp.max > 0 ? Math.min(100, (hp.current / hp.max) * 100) : 0
  const barColor =
    pct > 60 ? 'bg-jade-500' :
    pct > 30 ? 'bg-ember-400' :
    pct > 0  ? 'bg-crimson-500' :
               'bg-crimson-700 animate-pulse-slow'

  async function updateMax(value: string) {
    const n = parseInt(value)
    if (isNaN(n) || n < 0) return
    // When setting max HP for the first time (was 0), also set current to max
    const newCurrent = hp.max === 0 ? n : Math.min(hp.current, n)
    await updateCharacter(character.id, {
      hp: { current: newCurrent, max: n, temp: hp.temp },
    })
  }

  return (
    <div className="card p-4 space-y-3">
      {/* HP display */}
      <div className="flex items-end justify-between">
        <div>
          <p className="label">Hit Points</p>
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono text-4xl font-medium text-ash-100">{hp.current}</span>
            <span className="text-ash-500 text-lg">/</span>
            <input
              className="w-14 bg-transparent font-mono text-2xl text-ash-400 border-b border-obsidian-600 focus:border-ember-500 outline-none text-center"
              type="number"
              min="0"
              value={hp.max || ''}
              placeholder="Max"
              onChange={e => updateMax(e.target.value)}
              title="Set maximum HP"
            />
            {hp.temp > 0 && (
              <span className="ml-2 text-arcane-400 font-mono text-lg">+{hp.temp}</span>
            )}
          </div>
          {hp.max === 0 && (
            <p className="text-ash-600 text-xs mt-1">↑ Set your max HP first</p>
          )}
        </div>
        {hp.current === 0 && hp.max > 0 && (
          <span className="text-crimson-400 font-display text-xs tracking-widest animate-pulse">
            UNCONSCIOUS
          </span>
        )}
      </div>

      {/* HP Bar */}
      <div className="h-2 rounded-full bg-obsidian-700 overflow-hidden">
        <div className={`h-full rounded-full transition-all duration-500 ${barColor}`} style={{ width: `${pct}%` }} />
      </div>
      {hp.temp > 0 && (
        <div className="h-1 rounded-full bg-obsidian-700 overflow-hidden -mt-2">
          <div className="h-full rounded-full bg-arcane-400/60" style={{ width: `${Math.min(100, (hp.temp / hp.max) * 100)}%` }} />
        </div>
      )}

      {/* Adjuster */}
      <div className="flex gap-2 pt-1">
        <input
          className="input font-mono text-center text-lg w-20 flex-shrink-0"
          type="number"
          min="0"
          placeholder="0"
          value={delta}
          onChange={e => setDelta(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && apply()}
        />
        <div className="flex gap-1.5 flex-1">
          <button
            className={`flex-1 py-1.5 rounded text-sm font-display tracking-wide transition-colors ${
              mode === 'damage'
                ? 'bg-crimson-600 text-white'
                : 'bg-obsidian-700 text-ash-400 hover:text-ash-200'
            }`}
            onClick={() => setMode('damage')}
          >
            Damage
          </button>
          <button
            className={`flex-1 py-1.5 rounded text-sm font-display tracking-wide transition-colors ${
              mode === 'heal'
                ? 'bg-jade-500 text-obsidian-950'
                : 'bg-obsidian-700 text-ash-400 hover:text-ash-200'
            }`}
            onClick={() => setMode('heal')}
          >
            Heal
          </button>
          <button
            className="flex-1 py-1.5 rounded text-sm font-display tracking-wide bg-obsidian-700 text-arcane-400 hover:bg-obsidian-600 transition-colors"
            onClick={setTemp}
            title="Set temporary HP (takes the higher value)"
          >
            Temp
          </button>
        </div>
      </div>
      <button
        className="btn-primary w-full"
        onClick={apply}
        disabled={busy || !delta || parseInt(delta) <= 0}
      >
        Apply
      </button>
    </div>
  )
}
