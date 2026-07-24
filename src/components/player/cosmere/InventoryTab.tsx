import { useState } from 'react'
import type { Character, CosmereData, CosmereItem } from '../../../types'
import { blankCosmereData } from '../../../types'
import { updateCharacter } from '../../../lib/db'

interface Props { character: Character; readonly?: boolean }

function genId() { return Math.random().toString(36).slice(2, 9) }

function blankItem(): CosmereItem {
  return { id: genId(), name: '', category: '', amount: 1, value: 0, weight: 0 }
}

export default function InventoryTab({ character, readonly = false }: Props) {
  const cosmere: CosmereData = { ...blankCosmereData(), ...character.cosmere }
  const items = cosmere.inventory ?? []

  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<CosmereItem | null>(null)

  function openNew() { setForm(blankItem()); setEditingId('__new__') }
  function openEdit(item: CosmereItem) { setForm({ ...item }); setEditingId(item.id) }
  function cancel() { setForm(null); setEditingId(null) }
  function setField(field: keyof CosmereItem, value: string | number) {
    setForm(f => f ? { ...f, [field]: value } : f)
  }

  async function updateCosmere(patch: Partial<CosmereData>) {
    await updateCharacter(character.id, { cosmere: { ...cosmere, ...patch } })
  }

  async function save() {
    if (!form) return
    const inventory = editingId === '__new__'
      ? [...items, form]
      : items.map(i => i.id === editingId ? form : i)
    await updateCosmere({ inventory })
    cancel()
  }

  async function remove(id: string) {
    await updateCosmere({ inventory: items.filter(i => i.id !== id) })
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

      {/* Items */}
      <div className="card-inner p-4">
        <div className="flex items-center justify-between mb-3">
          <p className="section-title mb-0">Inventory</p>
          {!readonly && editingId === null && (
            <button className="btn-ghost text-xs" onClick={openNew}>+ Add Item</button>
          )}
        </div>

        {items.length === 0 && editingId === null && (
          <p className="text-ash-400 text-sm text-center py-4">No items added yet</p>
        )}

        {items.length > 0 && (
          <div className="space-y-2">
            <div className="grid grid-cols-12 gap-2 text-ash-400 text-xs font-display tracking-wider px-1 mb-1">
              <span className="col-span-4">Name</span>
              <span className="col-span-3">Category</span>
              <span className="col-span-1 text-center">Qty</span>
              <span className="col-span-1 text-center">Value</span>
              <span className="col-span-1 text-center">Wt</span>
              <span className="col-span-2" />
            </div>
            {items.map(item => (
              <div key={item.id} className="grid grid-cols-12 gap-2 items-center bg-obsidian-800/50 rounded px-2 py-2">
                <span className="col-span-4 text-ash-200 text-sm truncate">{item.name}</span>
                <span className="col-span-3 text-ash-400 text-sm truncate">{item.category || '—'}</span>
                <span className="col-span-1 text-center font-mono text-sm text-ash-300">{item.amount}</span>
                <span className="col-span-1 text-center font-mono text-sm text-ash-300">{item.value}</span>
                <span className="col-span-1 text-center font-mono text-sm text-ash-300">{item.weight}</span>
                {!readonly && (
                  <div className="col-span-2 flex gap-1 justify-end">
                    <button className="text-ash-400 hover:text-ash-200 text-xs transition-colors" onClick={() => openEdit(item)}>Edit</button>
                    <button className="text-ash-400 hover:text-crimson-400 text-xs transition-colors" onClick={() => remove(item.id)}>✕</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Inline form */}
        {form && editingId !== null && (
          <div className="mt-4 pt-4 border-t border-obsidian-700 space-y-3 animate-slide-up">
            <p className="text-ash-400 text-xs font-display tracking-widest uppercase">
              {editingId === '__new__' ? 'New Item' : 'Edit Item'}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Name</label>
                <input className="input" value={form.name} onChange={e => setField('name', e.target.value)} placeholder="Sphere pouch" autoFocus />
              </div>
              <div>
                <label className="label">Category</label>
                <input className="input" value={form.category} onChange={e => setField('category', e.target.value)} placeholder="Gear, weapon…" />
              </div>
              <div>
                <label className="label">Amount</label>
                <input className="input font-mono" type="number" min={0} value={form.amount} onChange={e => setField('amount', parseInt(e.target.value) || 0)} />
              </div>
              <div>
                <label className="label">Value (marks)</label>
                <input className="input font-mono" type="number" min={0} value={form.value} onChange={e => setField('value', parseFloat(e.target.value) || 0)} />
              </div>
              <div>
                <label className="label">Weight</label>
                <input className="input font-mono" type="number" min={0} step="0.1" value={form.weight} onChange={e => setField('weight', parseFloat(e.target.value) || 0)} />
              </div>
            </div>
            <div className="flex gap-2">
              <button className="btn-primary flex-1" onClick={save} disabled={!form.name}>Save</button>
              <button className="btn-ghost flex-1" onClick={cancel}>Cancel</button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
