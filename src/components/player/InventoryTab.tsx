import type { Character } from '../../types'
import { updateCharacter } from '../../lib/db'
import NumInput from '../shared/NumInput'
import EquipmentNotes from '../shared/EquipmentNotes'
import InventoryList from '../shared/InventoryList'

interface Props { character: Character; readonly?: boolean }

export default function InventoryTab({ character, readonly = false }: Props) {
  return (
    <div className="space-y-5 animate-fade-in">
      <CurrencyPanel character={character} readonly={readonly} />
      <EquipmentNotes character={character} readonly={readonly} />
      <InventoryList
        items={character.inventory ?? []}
        readonly={readonly}
        onChange={inventory => updateCharacter(character.id, { inventory })}
      />
    </div>
  )
}

function CurrencyPanel({ character, readonly }: Props) {
  const currencies: { key: keyof typeof character.currency; label: string; color: string }[] = [
    { key: 'cp', label: 'CP', color: 'text-amber-600' },
    { key: 'sp', label: 'SP', color: 'text-ash-400' },
    { key: 'ep', label: 'EP', color: 'text-ash-300' },
    { key: 'gp', label: 'GP', color: 'text-yellow-400' },
    { key: 'pp', label: 'PP', color: 'text-arcane-400' },
  ]

  async function update(key: keyof typeof character.currency, n: number) {
    if (readonly) return
    await updateCharacter(character.id, { currency: { ...character.currency, [key]: n } })
  }

  return (
    <div className="card-inner p-4">
      <p className="section-title">Currency</p>
      <div className="grid grid-cols-5 gap-2">
        {currencies.map(({ key, label, color }) => (
          <div key={key} className="stat-box">
            <p className={`font-display text-xs font-semibold ${color}`}>{label}</p>
            {readonly ? (
              <p className="font-mono text-lg text-ash-100 mt-1">{character.currency[key]}</p>
            ) : (
              <NumInput
                className="w-16 bg-transparent text-center font-mono text-lg text-ash-100 border-b border-obsidian-600 focus:border-ember-500 outline-none mt-1"
                min={0}
                value={character.currency[key]}
                onCommit={n => update(key, n)}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
