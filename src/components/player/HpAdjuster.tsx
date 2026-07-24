import { useState } from 'react'
import type { Character } from '../../types'
import { updateCharacter } from '../../lib/db'
import NumInput from '../shared/NumInput'

interface Props { character: Character }

export default function HpAdjuster({ character }: Props) {
  const [delta, setDelta] = useState('')
  const [mode, setMode] = useState<'damage' | 'heal' | 'temp'>('damage')
  const [busy, setBusy] = useState(false)

  const { hp } = character

  async function apply() {
    const n = parseInt(delta)
    if (!n || n <= 0) return
    setBusy(true)

    if (mode === 'temp') {
      // Temp HP doesn't stack — keep the higher value
      await updateCharacter(character.id, {
        hp: { ...hp, temp: Math.max(hp.temp, n) },
      })
    } else if (mode === 'damage') {
      let newCurrent = hp.current
      let newTemp = hp.temp
      if (newTemp > 0) {
        const absorbed = Math.min(newTemp, n)
        newTemp -= absorbed
        newCurrent -= (n - absorbed)
      } else {
        newCurrent -= n
      }
      await updateCharacter(character.id, {
        hp: { current: Math.max(0, newCurrent), max: hp.max, temp: newTemp },
      })
    } else {
      // heal
      const newCurrent = Math.min(hp.max, hp.current + n)
      await updateCharacter(character.id, {
        hp: { current: newCurrent, max: hp.max, temp: hp.temp },
        // Reset death saves when healing from 0
        ...(hp.current === 0 ? { deathSaves: { successes: 0, failures: 0 } } : {}),
      })
    }

    setDelta('')
    setBusy(false)
  }

  async function updateMax(n: number) {
    // Shift current HP by the same delta so existing damage is preserved
    // (e.g. leveling up adds max HP without fully healing the character).
    const newCurrent = hp.max === 0 ? n : Math.max(0, Math.min(n, hp.current + (n - hp.max)))
    await updateCharacter(character.id, {
      hp: { current: newCurrent, max: n, temp: hp.temp },
    })
  }

  const pct = hp.max > 0 ? Math.min(100, (hp.current / hp.max) * 100) : 0
  const barColor =
    pct > 60 ? 'bg-jade-500' :
    pct > 30 ? 'bg-ember-400' :
    pct > 0  ? 'bg-crimson-500' :
               'bg-crimson-700 animate-pulse-slow'

  return (
    <div className="card p-4 space-y-3">
      {/* HP display */}
      <div className="flex items-end justify-between">
        <div>
          <p className="label">Hit Points</p>
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono text-4xl font-medium text-ash-100">{hp.current}</span>
            <span className="text-ash-400 text-lg">/</span>
            <NumInput
              className="w-14 bg-transparent font-mono text-2xl text-ash-400 border-b border-obsidian-600 focus:border-ember-500 outline-none text-center"
              min={0}
              value={hp.max}
              placeholder="Max"
              onCommit={updateMax}
              title="Set maximum HP"
            />
            {hp.temp > 0 && (
              <span className="ml-2 text-arcane-400 font-mono text-lg">+{hp.temp} temp</span>
            )}
          </div>
          {hp.max === 0 && (
            <p className="text-ash-400 text-xs mt-1">↑ Set your max HP first</p>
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

      {/* Mode selector */}
      <div className="flex gap-1.5">
        {(['damage', 'heal', 'temp'] as const).map(m => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className={`flex-1 py-1.5 rounded text-sm font-display tracking-wide transition-colors capitalize ${
              mode === m
                ? m === 'damage' ? 'bg-crimson-600 text-white'
                  : m === 'heal' ? 'bg-jade-500 text-obsidian-950'
                  : 'bg-arcane-500 text-white'
                : 'bg-obsidian-700 text-ash-400 hover:text-ash-200'
            }`}
          >
            {m === 'temp' ? 'Temp HP' : m.charAt(0).toUpperCase() + m.slice(1)}
          </button>
        ))}
      </div>

      {/* Amount input + Apply */}
      <div className="flex gap-2">
        <input
          className="input font-mono text-center text-lg flex-1"
          type="number"
          inputMode="numeric"
          min="0"
          placeholder="Amount"
          value={delta}
          onChange={e => setDelta(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && apply()}
        />
        <button
          className="btn-primary px-6"
          onClick={apply}
          disabled={busy || !delta || parseInt(delta) <= 0}
        >
          Apply
        </button>
      </div>

      {mode === 'temp' && (
        <p className="text-ash-400 text-xs">
          Temp HP doesn&apos;t stack — keeps the higher value.
        </p>
      )}
    </div>
  )
}
