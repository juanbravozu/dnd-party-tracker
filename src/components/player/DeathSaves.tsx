import type { Character } from '../../types'
import { updateCharacter } from '../../lib/db'

interface Props {
  character: Character
  readonly?: boolean
}

export default function DeathSaves({ character, readonly = false }: Props) {
  const { deathSaves, hp } = character

  if (hp.current > 0) return null

  async function toggle(type: 'successes' | 'failures', index: number) {
    if (readonly) return
    const current = deathSaves[type]
    const next = current > index ? index : index + 1
    await updateCharacter(character.id, {
      deathSaves: { ...deathSaves, [type]: Math.min(3, next) },
    })
  }

  return (
    <div className="card p-4 border-crimson-600/40">
      <p className="label text-crimson-400 mb-3">Death Saving Throws</p>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <p className="text-xs text-ash-400 mb-2">Successes</p>
          <div className="flex gap-2">
            {[0, 1, 2].map(i => (
              <button
                key={i}
                onClick={() => toggle('successes', i)}
                disabled={readonly}
                className={`w-7 h-7 rounded-full border-2 transition-all ${
                  i < deathSaves.successes
                    ? 'bg-jade-500 border-jade-500'
                    : 'border-ash-600 hover:border-jade-500'
                } ${readonly ? 'cursor-default' : 'cursor-pointer'}`}
              />
            ))}
          </div>
        </div>
        <div>
          <p className="text-xs text-ash-400 mb-2">Failures</p>
          <div className="flex gap-2">
            {[0, 1, 2].map(i => (
              <button
                key={i}
                onClick={() => toggle('failures', i)}
                disabled={readonly}
                className={`w-7 h-7 rounded-full border-2 transition-all ${
                  i < deathSaves.failures
                    ? 'bg-crimson-500 border-crimson-500'
                    : 'border-ash-600 hover:border-crimson-500'
                } ${readonly ? 'cursor-default' : 'cursor-pointer'}`}
              />
            ))}
          </div>
        </div>
      </div>
      {deathSaves.successes >= 3 && (
        <p className="text-jade-400 text-xs font-display tracking-wider mt-3">Stabilized</p>
      )}
      {deathSaves.failures >= 3 && (
        <p className="text-crimson-400 text-xs font-display tracking-wider mt-3 animate-pulse">Character has died</p>
      )}
    </div>
  )
}
