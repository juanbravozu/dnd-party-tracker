import { useState } from 'react'
import type { Condition } from '../../types'
import { CONDITION_LABELS } from '../../types'

const CONDITION_COLORS: Record<Condition, string> = {
  blinded: 'border-ash-500 text-ash-400',
  charmed: 'border-arcane-400 text-arcane-400',
  deafened: 'border-ash-500 text-ash-400',
  exhaustion: 'border-amber-600 text-amber-500',
  frightened: 'border-crimson-500 text-crimson-400',
  grappled: 'border-amber-700 text-amber-600',
  incapacitated: 'border-crimson-600 text-crimson-500',
  invisible: 'border-arcane-500 text-arcane-400',
  paralyzed: 'border-crimson-600 text-crimson-500',
  petrified: 'border-ash-600 text-ash-500',
  poisoned: 'border-jade-600 text-jade-500',
  prone: 'border-amber-700 text-amber-600',
  restrained: 'border-amber-600 text-amber-500',
  stunned: 'border-crimson-500 text-crimson-400',
  unconscious: 'border-crimson-700 text-crimson-600',
}

interface Props {
  active: Condition[]
  onChange: (conditions: Condition[]) => void
  compact?: boolean
}

export default function ConditionSelector({ active, onChange, compact = false }: Props) {
  const [open, setOpen] = useState(false)
  const all = Object.keys(CONDITION_LABELS) as Condition[]

  function toggle(c: Condition) {
    onChange(active.includes(c) ? active.filter(x => x !== c) : [...active, c])
  }

  return (
    <div className="relative">
      {/* Active condition badges */}
      <div className="flex flex-wrap gap-1">
        {active.map(c => (
          <span
            key={c}
            className={`condition-badge ${CONDITION_COLORS[c]} cursor-pointer hover:opacity-70`}
            onClick={() => toggle(c)}
            title="Click to remove"
          >
            {CONDITION_LABELS[c]}
          </span>
        ))}
        <button
          onClick={() => setOpen(!open)}
          className="text-xs text-ash-600 hover:text-ash-400 transition-colors px-1"
          title="Add condition"
        >
          {active.length === 0 ? '+ Condition' : '+'}
        </button>
      </div>

      {/* Dropdown */}
      {open && (
        <div className="absolute left-0 top-full mt-1 z-50 bg-obsidian-800 border border-obsidian-600 rounded-lg p-2 shadow-xl w-64 animate-slide-up">
          <p className="text-ash-500 text-xs font-display tracking-wider mb-2 px-1">Toggle Conditions</p>
          <div className="grid grid-cols-2 gap-1">
            {all.map(c => (
              <button
                key={c}
                onClick={() => toggle(c)}
                className={`text-left text-xs px-2 py-1 rounded transition-colors ${
                  active.includes(c)
                    ? `bg-obsidian-700 ${CONDITION_COLORS[c]}`
                    : 'text-ash-500 hover:text-ash-300 hover:bg-obsidian-700'
                }`}
              >
                {active.includes(c) ? '✓ ' : ''}{CONDITION_LABELS[c]}
              </button>
            ))}
          </div>
          <button
            onClick={() => setOpen(false)}
            className="mt-2 w-full text-center text-xs text-ash-600 hover:text-ash-400"
          >
            Close
          </button>
        </div>
      )}
    </div>
  )
}
