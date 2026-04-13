import type { Character } from '../../types'
import { updateCharacter } from '../../lib/db'

interface Props { character: Character; readonly?: boolean }

const CLASSES = [
  'Artificer','Barbarian','Bard','Cleric','Druid','Fighter',
  'Monk','Paladin','Ranger','Rogue','Sorcerer','Warlock','Wizard',
]

const RACES = [
  'Dragonborn','Dwarf','Elf','Gnome','Half-Elf','Half-Orc',
  'Halfling','Human','Tiefling','Aasimar','Tabaxi','Tortle','Other',
]

export default function CharacterHeader({ character, readonly = false }: Props) {
  async function update(field: keyof Character, value: string | number) {
    await updateCharacter(character.id, { [field]: value } as Partial<Character>)
  }

  const Field = ({ field, label, type = 'text', options, placeholder }: {
    field: keyof Character
    label: string
    type?: string
    options?: string[]
    placeholder?: string
  }) => (
    <div>
      <label className="label">{label}</label>
      {readonly ? (
        <p className="text-ash-200 text-sm font-body">{(character[field] as string | number) || '—'}</p>
      ) : options ? (
        <select
          className="input"
          value={character[field] as string}
          onChange={e => update(field, e.target.value)}
        >
          <option value="">Select…</option>
          {options.map(o => <option key={o} value={o}>{o}</option>)}
        </select>
      ) : (
        <input
          className="input"
          type={type}
          value={character[field] as string | number}
          placeholder={placeholder}
          onChange={e => update(field, type === 'number' ? parseInt(e.target.value) || 0 : e.target.value)}
        />
      )}
    </div>
  )

  return (
    <div className="card-inner p-4 space-y-4">
      {/* Name row */}
      <div>
        {readonly ? (
          <h2 className="font-display text-2xl text-ash-100">{character.name || 'Unnamed Hero'}</h2>
        ) : (
          <input
            className="bg-transparent border-b-2 border-obsidian-600 focus:border-ember-500 outline-none
                       font-display text-2xl text-ash-100 w-full pb-1 placeholder-ash-600"
            value={character.name}
            placeholder="Character Name"
            onChange={e => update('name', e.target.value)}
          />
        )}
      </div>

      {/* Identity grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Field field="class" label="Class" options={CLASSES} />
        <Field field="subclass" label="Subclass" placeholder="Path of the Totem Warrior" />
        <Field field="race" label="Race" options={RACES} />
        <Field field="level" label="Level" type="number" />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Field field="background" label="Background" placeholder="Acolyte" />
        <Field field="alignment" label="Alignment" placeholder="Neutral Good" />
        <Field field="experiencePoints" label="Experience Points" type="number" />
        <div>
          <label className="label">Inspiration</label>
          {readonly ? (
            <p className="text-ash-200 text-sm">{character.inspiration ? '✦ Inspired' : '—'}</p>
          ) : (
            <button
              onClick={() => updateCharacter(character.id, { inspiration: !character.inspiration })}
              className={`px-3 py-1.5 rounded text-sm font-display tracking-wide transition-all ${
                character.inspiration
                  ? 'bg-yellow-500/20 border border-yellow-500/50 text-yellow-400'
                  : 'border border-obsidian-600 text-ash-500 hover:border-ash-500'
              }`}
            >
              {character.inspiration ? '✦ Inspired' : 'No Inspiration'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
