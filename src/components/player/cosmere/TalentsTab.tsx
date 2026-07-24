import { useState } from 'react'
import type { Character, CosmereData, CosmereTalent } from '../../../types'
import { blankCosmereData } from '../../../types'
import { updateCharacter } from '../../../lib/db'

interface Props { character: Character; readonly?: boolean }

function genId() { return Math.random().toString(36).slice(2, 9) }

export default function TalentsTab({ character, readonly = false }: Props) {
  const cosmere: CosmereData = { ...blankCosmereData(), ...character.cosmere }
  const [expanded, setExpanded] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<CosmereTalent | null>(null)

  const blank: CosmereTalent = { id: genId(), name: '', source: '', description: '' }

  async function save(talent: CosmereTalent) {
    const talents = editing && cosmere.talents.some(t => t.id === editing.id)
      ? cosmere.talents.map(t => t.id === editing.id ? talent : t)
      : [...cosmere.talents, talent]
    await updateCharacter(character.id, { cosmere: { ...cosmere, talents } })
    setEditing(null)
    setShowForm(false)
  }

  async function remove(id: string) {
    await updateCharacter(character.id, {
      cosmere: { ...cosmere, talents: cosmere.talents.filter(t => t.id !== id) },
    })
  }

  return (
    <div className="animate-fade-in">
      <div className="card-inner p-4">
        <div className="flex items-center justify-between mb-3">
          <p className="section-title mb-0">Talents</p>
          {!readonly && (
            <button className="btn-ghost text-xs" onClick={() => { setEditing(blank); setShowForm(true) }}>+ Add</button>
          )}
        </div>

        {cosmere.talents.length === 0 && !showForm && (
          <p className="text-ash-400 text-sm text-center py-4">No talents added yet</p>
        )}

        <div className="space-y-2">
          {cosmere.talents.map(talent => (
            <div key={talent.id} className="border border-obsidian-700 rounded overflow-hidden">
              <button
                className="w-full flex items-center justify-between px-3 py-2 hover:bg-obsidian-800/50 transition-colors text-left"
                onClick={() => setExpanded(expanded === talent.id ? null : talent.id)}
              >
                <div>
                  <span className="text-ash-200 text-sm font-display">{talent.name}</span>
                  {talent.source && <span className="text-ash-400 text-xs ml-2">({talent.source})</span>}
                </div>
                <div className="flex items-center gap-2">
                  {!readonly && (
                    <>
                      <span
                        className="text-ash-400 hover:text-ash-200 text-xs"
                        onClick={e => { e.stopPropagation(); setEditing(talent); setShowForm(true) }}
                      >Edit</span>
                      <span
                        className="text-ash-400 hover:text-crimson-400 text-xs"
                        onClick={e => { e.stopPropagation(); remove(talent.id) }}
                      >✕</span>
                    </>
                  )}
                  <span className="text-ash-400 text-xs">{expanded === talent.id ? '▲' : '▼'}</span>
                </div>
              </button>
              {expanded === talent.id && (
                <div className="px-3 pb-3 border-t border-obsidian-700">
                  <p className="text-ash-400 text-sm mt-2 whitespace-pre-wrap">{talent.description}</p>
                </div>
              )}
            </div>
          ))}
        </div>

        {showForm && editing && (
          <TalentForm
            initial={editing}
            onSave={save}
            onCancel={() => { setShowForm(false); setEditing(null) }}
          />
        )}
      </div>
    </div>
  )
}

function TalentForm({ initial, onSave, onCancel }: {
  initial: CosmereTalent; onSave: (t: CosmereTalent) => void; onCancel: () => void
}) {
  const [form, setForm] = useState<CosmereTalent>(initial)
  const set = (field: keyof CosmereTalent, value: string) => setForm(f => ({ ...f, [field]: value }))

  return (
    <div className="mt-3 pt-3 border-t border-obsidian-700 space-y-3 animate-slide-up">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Talent Name</label>
          <input className="input" value={form.name} onChange={e => set('name', e.target.value)} placeholder="Gravitation" />
        </div>
        <div>
          <label className="label">Source</label>
          <input className="input" value={form.source} onChange={e => set('source', e.target.value)} placeholder="Windrunner" />
        </div>
      </div>
      <div>
        <label className="label">Description</label>
        <textarea className="input resize-none h-24 text-sm" value={form.description} onChange={e => set('description', e.target.value)} placeholder="Describe the talent…" />
      </div>
      <div className="flex gap-2">
        <button className="btn-primary flex-1" onClick={() => onSave(form)} disabled={!form.name}>Save</button>
        <button className="btn-ghost flex-1" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  )
}
