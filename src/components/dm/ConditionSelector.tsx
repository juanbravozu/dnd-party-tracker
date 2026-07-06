import { useState } from 'react'
import type { ActiveCondition, ConditionDefinition } from '../../types'
import { getConditionDef, getConditionColor } from '../../lib/conditions'

interface Props {
  active: ActiveCondition[]
  library: ConditionDefinition[]
  onChange: (conditions: ActiveCondition[]) => void
}

export default function ConditionSelector({ active, library, onChange }: Props) {
  const [open, setOpen] = useState(false)

  function isActive(id: string) {
    return active.some(c => c.conditionId === id)
  }

  function add(def: ConditionDefinition) {
    onChange([...active, { conditionId: def.id, level: def.hasLevels ? 1 : -1 }])
  }

  function remove(conditionId: string) {
    onChange(active.filter(c => c.conditionId !== conditionId))
  }

  function toggle(def: ConditionDefinition) {
    if (isActive(def.id)) remove(def.id)
    else add(def)
  }

  function setLevel(def: ConditionDefinition, level: number) {
    if (level < 1) return remove(def.id)
    const clamped = Math.min(level, def.maxLevel ?? level)
    onChange(active.map(c => c.conditionId === def.id ? { ...c, level: clamped } : c))
  }

  return (
    <div className="relative">
      {/* Active condition badges */}
      <div className="flex flex-wrap gap-1 items-center">
        {active.map(item => {
          const def = getConditionDef(item.conditionId, library)
          const color = getConditionColor(item.conditionId, library)
          const name = def?.name ?? item.conditionId
          const level = item.level ?? 1

          if (def?.hasLevels) {
            return (
              <span key={item.conditionId} className={`condition-badge ${color} flex items-center gap-1`}>
                <button
                  className="hover:opacity-70 -mr-0.5"
                  onClick={() => setLevel(def, level - 1)}
                  title="Decrease level"
                >−</button>
                {name} {level}
                <button
                  className="hover:opacity-70 -ml-0.5"
                  onClick={() => setLevel(def, level + 1)}
                  title="Increase level"
                  disabled={def.maxLevel !== undefined && level >= def.maxLevel}
                >+</button>
              </span>
            )
          }

          return (
            <span
              key={item.conditionId}
              className={`condition-badge ${color} cursor-pointer hover:opacity-70`}
              onClick={() => remove(item.conditionId)}
              title="Click to remove"
            >
              {name}
            </span>
          )
        })}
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
          <div className="grid grid-cols-2 gap-1 max-h-64 overflow-y-auto">
            {library.map(def => (
              <button
                key={def.id}
                onClick={() => toggle(def)}
                className={`text-left text-xs px-2 py-1 rounded transition-colors ${
                  isActive(def.id)
                    ? `bg-obsidian-700 ${def.color}`
                    : 'text-ash-500 hover:text-ash-300 hover:bg-obsidian-700'
                }`}
              >
                {isActive(def.id) ? '✓ ' : ''}{def.name}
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
