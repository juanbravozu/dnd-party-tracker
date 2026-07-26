import type { Character, CosmereData } from '../../../types'
import { blankCosmereData } from '../../../types'
import { updateCharacter } from '../../../lib/db'
import EquipmentNotes from '../../shared/EquipmentNotes'
import InventoryList from '../../shared/InventoryList'

interface Props { character: Character; readonly?: boolean }

export default function InventoryTab({ character, readonly = false }: Props) {
  const cosmere: CosmereData = { ...blankCosmereData(), ...character.cosmere }
  const items = cosmere.inventory ?? []

  async function updateCosmere(patch: Partial<CosmereData>) {
    await updateCharacter(character.id, { cosmere: { ...cosmere, ...patch } })
  }

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Money */}
      <div className="card-inner p-4">
        <p className="section-title">Money</p>
        <div className="stat-box py-3 w-32">
          <p className="stat-label">Marks</p>
          {readonly ? (
            <p className="stat-value text-2xl mt-1 font-mono">{cosmere.marks ?? 0}</p>
          ) : (
            <input
              className="w-24 bg-transparent text-center font-mono text-2xl text-ash-100 border-b border-obsidian-600 focus:border-ember-500 outline-none mt-1"
              type="number" min={0}
              value={cosmere.marks ?? 0}
              onChange={e => updateCosmere({ marks: parseInt(e.target.value) || 0 })}
            />
          )}
        </div>
      </div>

      <EquipmentNotes character={character} readonly={readonly} />

      <InventoryList
        items={items}
        readonly={readonly}
        onChange={inventory => updateCosmere({ inventory })}
      />
    </div>
  )
}
