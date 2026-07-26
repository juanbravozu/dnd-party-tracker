import { useState } from 'react'
import type { InventoryItem } from '../../types'

interface Props {
  items: InventoryItem[]
  readonly?: boolean
  onChange: (items: InventoryItem[]) => void
}

function genId() { return Math.random().toString(36).slice(2, 9) }

function blankItem(): InventoryItem {
  return { id: genId(), name: '', category: '', amount: 1, value: 0, weight: 0, description: '' }
}

// Shared structured item list — used by both D&D's and Cosmere's Inventory tabs. Each row
// is collapsible to show an optional description, same pattern as FeaturesTab/TalentsTab.
export default function InventoryList({ items, readonly = false, onChange }: Props) {
  const [expanded, setExpanded] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<InventoryItem | null>(null)

  function openNew() { setForm(blankItem()); setEditingId('__new__') }
  function openEdit(item: InventoryItem) { setForm({ ...item }); setEditingId(item.id) }
  function cancel() { setForm(null); setEditingId(null) }
  function setField(field: keyof InventoryItem, value: string | number) {
    setForm(f => f ? { ...f, [field]: value } : f)
  }

  function save() {
    if (!form) return
    const next = editingId === '__new__'
      ? [...items, form]
      : items.map(i => i.id === editingId ? form : i)
    onChange(next)
    cancel()
  }

  function remove(id: string) {
    onChange(items.filter(i => i.id !== id))
  }

  return (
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
            <span className="col-span-2">Category</span>
            <span className="col-span-1 text-center">Qty</span>
            <span className="col-span-1 text-center">Value</span>
            <span className="col-span-1 text-center">Wt</span>
            <span className="col-span-3" />
          </div>
          {items.map(item => (
            <div key={item.id} className="border border-obsidian-700 rounded overflow-hidden">
              <button
                className="w-full grid grid-cols-12 gap-2 items-center bg-obsidian-800/50 hover:bg-obsidian-800 transition-colors px-2 py-2 text-left"
                onClick={() => setExpanded(expanded === item.id ? null : item.id)}
              >
                <span className="col-span-4 text-ash-200 text-sm truncate">{item.name}</span>
                <span className="col-span-2 text-ash-400 text-sm truncate">{item.category || '—'}</span>
                <span className="col-span-1 text-center font-mono text-sm text-ash-300">{item.amount}</span>
                <span className="col-span-1 text-center font-mono text-sm text-ash-300">{item.value}</span>
                <span className="col-span-1 text-center font-mono text-sm text-ash-300">{item.weight}</span>
                <span className="col-span-3 flex items-center justify-end gap-2">
                  {!readonly && (
                    <>
                      <span
                        className="text-ash-400 hover:text-ash-200 text-xs transition-colors"
                        onClick={e => { e.stopPropagation(); openEdit(item) }}
                      >Edit</span>
                      <span
                        className="text-ash-400 hover:text-crimson-400 text-xs transition-colors"
                        onClick={e => { e.stopPropagation(); remove(item.id) }}
                      >✕</span>
                    </>
                  )}
                  <span className="text-ash-400 text-xs">{expanded === item.id ? '▲' : '▼'}</span>
                </span>
              </button>
              {expanded === item.id && (
                <div className="px-3 pb-3 pt-2 border-t border-obsidian-700">
                  <p className="text-ash-400 text-sm whitespace-pre-wrap">{item.description || 'No description.'}</p>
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
              <label className="label">Value</label>
              <input className="input font-mono" type="number" min={0} value={form.value} onChange={e => setField('value', parseFloat(e.target.value) || 0)} />
            </div>
            <div>
              <label className="label">Weight</label>
              <input className="input font-mono" type="number" min={0} step="0.1" value={form.weight} onChange={e => setField('weight', parseFloat(e.target.value) || 0)} />
            </div>
          </div>
          <div>
            <label className="label">Description (optional)</label>
            <textarea className="input resize-none h-20 text-sm" value={form.description ?? ''} onChange={e => setField('description', e.target.value)} placeholder="Notes, properties, flavor…" />
          </div>
          <div className="flex gap-2">
            <button className="btn-primary flex-1" onClick={save} disabled={!form.name}>Save</button>
            <button className="btn-ghost flex-1" onClick={cancel}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  )
}
