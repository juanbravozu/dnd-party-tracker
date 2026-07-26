import type { Character } from '../../types'
import { updateCharacter } from '../../lib/db'

interface Props { character: Character; readonly?: boolean }

// Freeform textarea bound to the universal `character.equipment` field — for small things
// a player wants to track without giving them a full structured inventory entry. Shared
// by both systems' Inventory tabs.
export default function EquipmentNotes({ character, readonly = false }: Props) {
  return (
    <div className="card-inner p-4">
      <p className="section-title">Quick Notes</p>
      <p className="text-ash-400 text-xs mb-2">Small things you&apos;re carrying that don&apos;t need a full inventory entry</p>
      {readonly ? (
        <p className="text-ash-300 text-sm whitespace-pre-wrap">{character.equipment || '—'}</p>
      ) : (
        <textarea
          className="input resize-none h-28 font-body text-sm"
          value={character.equipment}
          placeholder="Rations, a few spheres, spare bowstring…"
          onChange={e => updateCharacter(character.id, { equipment: e.target.value })}
        />
      )}
    </div>
  )
}
