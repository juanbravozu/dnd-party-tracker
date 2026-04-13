import { useState } from 'react'
import type { Character, Feature } from '../../types'
import { updateCharacter } from '../../lib/db'

interface Props { character: Character; readonly?: boolean }

function genId() { return Math.random().toString(36).slice(2, 9) }

export default function FeaturesTab({ character, readonly = false }: Props) {
  return (
    <div className="space-y-5 animate-fade-in">
      <CurrencyPanel character={character} readonly={readonly} />
      <EquipmentPanel character={character} readonly={readonly} />
      <FeaturesPanel character={character} readonly={readonly} />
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

  async function update(key: keyof typeof character.currency, value: string) {
    if (readonly) return
    const n = parseInt(value) || 0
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
              <input
                className="w-16 bg-transparent text-center font-mono text-lg text-ash-100 border-b border-obsidian-600 focus:border-ember-500 outline-none mt-1"
                type="number" min={0}
                value={character.currency[key]}
                onChange={e => update(key, e.target.value)}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

function EquipmentPanel({ character, readonly }: Props) {
  return (
    <div className="card-inner p-4">
      <p className="section-title">Equipment & Inventory</p>
      {readonly ? (
        <p className="text-ash-300 text-sm whitespace-pre-wrap">{character.equipment || '—'}</p>
      ) : (
        <textarea
          className="input resize-none h-36 font-body text-sm"
          value={character.equipment}
          placeholder="List your equipment, one per line…"
          onChange={e => updateCharacter(character.id, { equipment: e.target.value })}
        />
      )}
    </div>
  )
}

function FeaturesPanel({ character, readonly }: Props) {
  const [expanded, setExpanded] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Feature | null>(null)

  const blank: Feature = { id: genId(), name: '', source: '', description: '' }

  async function save(feat: Feature) {
    const features = editing
      ? character.features.map(f => f.id === editing.id ? feat : f)
      : [...character.features, feat]
    await updateCharacter(character.id, { features })
    setEditing(null)
    setShowForm(false)
  }

  async function remove(id: string) {
    await updateCharacter(character.id, { features: character.features.filter(f => f.id !== id) })
  }

  return (
    <div className="card-inner p-4">
      <div className="flex items-center justify-between mb-3">
        <p className="section-title mb-0">Features & Traits</p>
        {!readonly && (
          <button className="btn-ghost text-xs" onClick={() => { setEditing(blank); setShowForm(true) }}>+ Add</button>
        )}
      </div>

      {character.features.length === 0 && !showForm && (
        <p className="text-ash-600 text-sm text-center py-4">No features added yet</p>
      )}

      <div className="space-y-2">
        {character.features.map(feat => (
          <div key={feat.id} className="border border-obsidian-700 rounded overflow-hidden">
            <button
              className="w-full flex items-center justify-between px-3 py-2 hover:bg-obsidian-800/50 transition-colors text-left"
              onClick={() => setExpanded(expanded === feat.id ? null : feat.id)}
            >
              <div>
                <span className="text-ash-200 text-sm font-display">{feat.name}</span>
                {feat.source && <span className="text-ash-500 text-xs ml-2">({feat.source})</span>}
              </div>
              <div className="flex items-center gap-2">
                {!readonly && (
                  <>
                    <span
                      className="text-ash-500 hover:text-ash-200 text-xs"
                      onClick={e => { e.stopPropagation(); setEditing(feat); setShowForm(true) }}
                    >Edit</span>
                    <span
                      className="text-ash-500 hover:text-crimson-400 text-xs"
                      onClick={e => { e.stopPropagation(); remove(feat.id) }}
                    >✕</span>
                  </>
                )}
                <span className="text-ash-500 text-xs">{expanded === feat.id ? '▲' : '▼'}</span>
              </div>
            </button>
            {expanded === feat.id && (
              <div className="px-3 pb-3 border-t border-obsidian-700">
                <p className="text-ash-400 text-sm mt-2 whitespace-pre-wrap">{feat.description}</p>
              </div>
            )}
          </div>
        ))}
      </div>

      {showForm && editing && (
        <FeatureForm
          initial={editing}
          onSave={save}
          onCancel={() => { setShowForm(false); setEditing(null) }}
        />
      )}
    </div>
  )
}

function FeatureForm({ initial, onSave, onCancel }: {
  initial: Feature; onSave: (f: Feature) => void; onCancel: () => void
}) {
  const [form, setForm] = useState<Feature>(initial)
  const set = (field: keyof Feature, value: string) => setForm(f => ({ ...f, [field]: value }))

  return (
    <div className="mt-3 pt-3 border-t border-obsidian-700 space-y-3 animate-slide-up">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Feature Name</label>
          <input className="input" value={form.name} onChange={e => set('name', e.target.value)} placeholder="Second Wind" />
        </div>
        <div>
          <label className="label">Source</label>
          <input className="input" value={form.source} onChange={e => set('source', e.target.value)} placeholder="Fighter 1" />
        </div>
      </div>
      <div>
        <label className="label">Description</label>
        <textarea className="input resize-none h-24 text-sm" value={form.description} onChange={e => set('description', e.target.value)} placeholder="Describe the feature…" />
      </div>
      <div className="flex gap-2">
        <button className="btn-primary flex-1" onClick={() => onSave(form)} disabled={!form.name}>Save</button>
        <button className="btn-ghost flex-1" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  )
}
