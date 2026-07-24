import type { Character, CosmereData, CosmereGoal } from '../../../types'
import { blankCosmereData } from '../../../types'
import { updateCharacter } from '../../../lib/db'

interface Props { character: Character; readonly?: boolean }

function genId() { return Math.random().toString(36).slice(2, 9) }

export default function GoalsTab({ character, readonly = false }: Props) {
  const cosmere: CosmereData = { ...blankCosmereData(), ...character.cosmere }
  const goals = cosmere.goals ?? []

  async function updateGoals(next: CosmereGoal[]) {
    await updateCharacter(character.id, { cosmere: { ...cosmere, goals: next } })
  }

  function add() {
    updateGoals([...goals, { id: genId(), text: '', progress: 0 }])
  }
  function setText(id: string, text: string) {
    updateGoals(goals.map(g => g.id === id ? { ...g, text } : g))
  }
  function remove(id: string) {
    updateGoals(goals.filter(g => g.id !== id))
  }
  // Clicking a filled final pip clears it; otherwise sets progress to that pip.
  function setProgress(id: string, value: number) {
    updateGoals(goals.map(g => {
      if (g.id !== id) return g
      return { ...g, progress: g.progress === value ? value - 1 : value }
    }))
  }

  return (
    <div className="animate-fade-in">
      <div className="card-inner p-4">
        <div className="flex items-center justify-between mb-3">
          <p className="section-title mb-0">Goals</p>
          {!readonly && (
            <button className="btn-ghost text-xs" onClick={add}>+ Add Goal</button>
          )}
        </div>

        {goals.length === 0 && (
          <p className="text-ash-400 text-sm text-center py-4">No goals added yet</p>
        )}

        <div className="space-y-2">
          {goals.map(goal => (
            <div key={goal.id} className="flex items-center gap-3 bg-obsidian-800/50 rounded px-3 py-2">
              {readonly ? (
                <p className="flex-1 text-ash-200 text-sm">{goal.text || '—'}</p>
              ) : (
                <input
                  className="flex-1 bg-transparent border-b border-obsidian-600 focus:border-ember-500 outline-none text-ash-200 text-sm pb-0.5"
                  value={goal.text}
                  placeholder="Describe the goal…"
                  onChange={e => setText(goal.id, e.target.value)}
                />
              )}

              {/* 3-step progress tracker (spell-slot style) */}
              <div className="flex items-center gap-1 flex-shrink-0">
                {[1, 2, 3].map(step => {
                  const filled = goal.progress >= step
                  return (
                    <button
                      key={step}
                      disabled={readonly}
                      onClick={() => !readonly && setProgress(goal.id, step)}
                      className={`w-3.5 h-3.5 rounded-sm border transition-colors ${
                        filled ? 'bg-arcane-500 border-arcane-500' : 'border-ash-600 hover:border-arcane-400'
                      } ${readonly ? 'cursor-default' : 'cursor-pointer'}`}
                    />
                  )
                })}
              </div>

              {!readonly && (
                <button
                  className="text-ash-400 hover:text-crimson-400 text-sm transition-colors flex-shrink-0"
                  onClick={() => remove(goal.id)}
                >✕</button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
