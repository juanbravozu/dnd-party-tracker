import { useState } from 'react'
import type {
  ConditionDefinition, ConditionRule, ConditionPredicate, ConditionEffectAction,
  ConditionComparator, ConditionActionType, CustomCondition,
} from '../../types'
import {
  createCustomCondition, updateCustomCondition, deleteCustomCondition,
  createConditionRule, updateConditionRule, deleteConditionRule,
} from '../../lib/db'
import { CONDITION_COLOR_SWATCHES, describeRule } from '../../lib/conditions'

interface Props {
  customConditions: CustomCondition[]
  rules: ConditionRule[]
  library: ConditionDefinition[]
  partyId: string
}

const COMPARATOR_LABELS: Record<ConditionComparator, string> = {
  has: 'Has',
  not_has: "Doesn't have",
  level_gte: 'Level ≥',
  level_eq: 'Level =',
}

const ACTION_LABELS: Record<ConditionActionType, string> = {
  add: 'Add condition',
  remove: 'Remove condition',
  set_level: 'Set level to',
  increment_level: 'Increase level by 1',
  decrement_level: 'Decrease level by 1',
}

const blankCondition = (partyId: string): CustomCondition => ({
  id: '', partyId, name: '', color: CONDITION_COLOR_SWATCHES[0].value,
  hasLevels: false, maxLevel: undefined, description: '', createdAt: Date.now(),
})

const blankPredicate = (library: ConditionDefinition[]): ConditionPredicate => ({
  conditionId: library[0]?.id ?? '', comparator: 'has',
})

const blankAction = (library: ConditionDefinition[]): ConditionEffectAction => ({
  type: 'add', conditionId: library[0]?.id ?? '',
})

const blankRule = (partyId: string, library: ConditionDefinition[]): ConditionRule => ({
  id: '', partyId, name: '', enabled: true, joinOperator: 'AND',
  triggers: [blankPredicate(library)], actions: [blankAction(library)], createdAt: Date.now(),
})

export default function ConditionManager({ customConditions, rules, library, partyId }: Props) {
  const [section, setSection] = useState<'library' | 'rules'>('library')

  return (
    <div className="space-y-4">
      <div className="flex gap-1">
        <button
          className={`px-3 py-1.5 rounded text-xs font-display tracking-wider transition-colors ${
            section === 'library' ? 'bg-obsidian-700 text-ash-100' : 'text-ash-500 hover:text-ash-300'
          }`}
          onClick={() => setSection('library')}
        >Library</button>
        <button
          className={`px-3 py-1.5 rounded text-xs font-display tracking-wider transition-colors ${
            section === 'rules' ? 'bg-obsidian-700 text-ash-100' : 'text-ash-500 hover:text-ash-300'
          }`}
          onClick={() => setSection('rules')}
        >Rules</button>
      </div>

      {section === 'library'
        ? <LibrarySection customConditions={customConditions} partyId={partyId} />
        : <RulesSection rules={rules} library={library} partyId={partyId} />}
    </div>
  )
}

// ─── Library ─────────────────────────────────────────────────────────────────

function LibrarySection({ customConditions, partyId }: { customConditions: CustomCondition[]; partyId: string }) {
  const [editing, setEditing] = useState<CustomCondition | null>(null)
  const [creating, setCreating] = useState(false)

  async function save() {
    if (!editing) return
    if (creating) {
      await createCustomCondition({
        partyId: editing.partyId, name: editing.name, color: editing.color,
        hasLevels: editing.hasLevels, maxLevel: editing.hasLevels ? editing.maxLevel : -1,
        description: editing.description, createdAt: Date.now(),
      })
    } else {
      await updateCustomCondition(editing.id, {
        name: editing.name, color: editing.color,
        hasLevels: editing.hasLevels, maxLevel: editing.hasLevels ? editing.maxLevel : -1,
        description: editing.description,
      })
    }
    setEditing(null)
    setCreating(false)
  }

  async function remove(id: string) {
    if (confirm('Delete this condition? Any active instances of it will show as an unknown condition.')) {
      await deleteCustomCondition(id)
    }
  }

  if (editing) {
    return (
      <div className="space-y-4 animate-slide-up">
        <div className="flex items-center justify-between">
          <p className="section-title mb-0">{creating ? 'New Condition' : 'Edit Condition'}</p>
          <button className="text-ash-500 hover:text-ash-300 text-sm" onClick={() => { setEditing(null); setCreating(false) }}>Cancel</button>
        </div>

        <div>
          <label className="label">Name</label>
          <input className="input" value={editing.name} placeholder="Insanity" onChange={e => setEditing({ ...editing, name: e.target.value })} />
        </div>

        <div>
          <label className="label">Color</label>
          <div className="flex flex-wrap gap-1.5">
            {CONDITION_COLOR_SWATCHES.map(s => (
              <button
                key={s.value}
                title={s.label}
                className={`w-7 h-7 rounded-full border-2 flex items-center justify-center ${s.value} ${
                  editing.color === s.value ? 'ring-2 ring-offset-2 ring-offset-obsidian-900 ring-ash-300' : ''
                }`}
                onClick={() => setEditing({ ...editing, color: s.value })}
              >
                {editing.color === s.value && '✓'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="hasLevels"
            checked={editing.hasLevels}
            onChange={e => setEditing({ ...editing, hasLevels: e.target.checked, maxLevel: e.target.checked ? (editing.maxLevel ?? 3) : undefined })}
          />
          <label htmlFor="hasLevels" className="text-ash-300 text-sm">Has levels</label>
        </div>

        {editing.hasLevels && (
          <div>
            <label className="label">Max Level</label>
            <input
              className="input w-24 font-mono"
              type="number" min="2"
              value={editing.maxLevel ?? 3}
              onChange={e => setEditing({ ...editing, maxLevel: Math.max(2, parseInt(e.target.value) || 2) })}
            />
          </div>
        )}

        <div>
          <label className="label">Description (optional)</label>
          <input className="input" value={editing.description ?? ''} placeholder="What this condition does…" onChange={e => setEditing({ ...editing, description: e.target.value })} />
        </div>

        <button className="btn-primary w-full" onClick={save} disabled={!editing.name}>
          Save Condition
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="section-title mb-0">Custom Conditions</p>
        <button className="btn-ghost text-xs" onClick={() => { setEditing(blankCondition(partyId)); setCreating(true) }}>+ New Condition</button>
      </div>

      {customConditions.length === 0 ? (
        <div className="card-inner p-6 text-center">
          <p className="text-ash-600 text-sm">No custom conditions yet.</p>
          <p className="text-ash-600 text-xs mt-1">Create homebrew conditions to use alongside the standard 5e ones.</p>
        </div>
      ) : (
        <div className="space-y-1.5">
          {customConditions.map(c => (
            <div key={c.id} className="card-inner flex items-center justify-between px-3 py-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className={`w-3 h-3 rounded-full flex-shrink-0 ${c.color}`} />
                <span className="font-display text-sm text-ash-200 truncate">{c.name}</span>
                <span className="text-ash-600 text-xs flex-shrink-0">{c.hasLevels ? `Lv 1–${c.maxLevel}` : 'Toggle'}</span>
              </div>
              <div className="flex gap-2 flex-shrink-0">
                <button className="text-ash-500 hover:text-ash-200 text-xs transition-colors" onClick={() => { setEditing(c); setCreating(false) }}>Edit</button>
                <button className="text-ash-500 hover:text-crimson-400 text-xs transition-colors" onClick={() => remove(c.id)}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ─── Rules ───────────────────────────────────────────────────────────────────

function RulesSection({ rules, library, partyId }: { rules: ConditionRule[]; library: ConditionDefinition[]; partyId: string }) {
  const [editing, setEditing] = useState<ConditionRule | null>(null)
  const [creating, setCreating] = useState(false)

  function conditionDef(id: string) {
    return library.find(d => d.id === id)
  }

  function updateTrigger(idx: number, patch: Partial<ConditionPredicate>) {
    if (!editing) return
    setEditing({ ...editing, triggers: editing.triggers.map((t, i) => i === idx ? { ...t, ...patch } : t) })
  }

  function addTrigger() {
    if (!editing) return
    setEditing({ ...editing, triggers: [...editing.triggers, blankPredicate(library)] })
  }

  function removeTrigger(idx: number) {
    if (!editing) return
    setEditing({ ...editing, triggers: editing.triggers.filter((_, i) => i !== idx) })
  }

  function updateAction(idx: number, patch: Partial<ConditionEffectAction>) {
    if (!editing) return
    setEditing({ ...editing, actions: editing.actions.map((a, i) => i === idx ? { ...a, ...patch } : a) })
  }

  function addAction() {
    if (!editing) return
    setEditing({ ...editing, actions: [...editing.actions, blankAction(library)] })
  }

  function removeAction(idx: number) {
    if (!editing) return
    setEditing({ ...editing, actions: editing.actions.filter((_, i) => i !== idx) })
  }

  async function save() {
    if (!editing) return
    if (creating) {
      await createConditionRule({
        partyId: editing.partyId, name: editing.name, enabled: editing.enabled,
        joinOperator: editing.joinOperator, triggers: editing.triggers, actions: editing.actions,
        createdAt: Date.now(),
      })
    } else {
      await updateConditionRule(editing.id, {
        name: editing.name, enabled: editing.enabled, joinOperator: editing.joinOperator,
        triggers: editing.triggers, actions: editing.actions,
      })
    }
    setEditing(null)
    setCreating(false)
  }

  async function remove(id: string) {
    if (confirm('Delete this rule?')) await deleteConditionRule(id)
  }

  async function move(id: string, dir: 'up' | 'down') {
    const idx = rules.findIndex(r => r.id === id)
    const swapIdx = dir === 'up' ? idx - 1 : idx + 1
    if (idx < 0 || swapIdx < 0 || swapIdx >= rules.length) return
    const a = rules[idx], b = rules[swapIdx]
    await Promise.all([
      updateConditionRule(a.id, { createdAt: b.createdAt }),
      updateConditionRule(b.id, { createdAt: a.createdAt }),
    ])
  }

  if (editing) {
    return (
      <div className="space-y-4 animate-slide-up">
        <div className="flex items-center justify-between">
          <p className="section-title mb-0">{creating ? 'New Rule' : 'Edit Rule'}</p>
          <button className="text-ash-500 hover:text-ash-300 text-sm" onClick={() => { setEditing(null); setCreating(false) }}>Cancel</button>
        </div>

        <div className="flex items-end gap-3">
          <div className="flex-1">
            <label className="label">Rule Name</label>
            <input className="input" value={editing.name} placeholder="Insanity Overload" onChange={e => setEditing({ ...editing, name: e.target.value })} />
          </div>
          <label className="flex items-center gap-1.5 text-ash-300 text-sm pb-2">
            <input type="checkbox" checked={editing.enabled} onChange={e => setEditing({ ...editing, enabled: e.target.checked })} />
            Enabled
          </label>
        </div>

        {/* Triggers */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="section-title mb-0">If…</p>
            <div className="flex items-center gap-2">
              {editing.triggers.length > 1 && (
                <div className="flex gap-1">
                  {(['AND', 'OR'] as const).map(op => (
                    <button
                      key={op}
                      className={`px-2 py-1 rounded text-xs font-display ${editing.joinOperator === op ? 'bg-ember-600 text-white' : 'bg-obsidian-700 text-ash-400'}`}
                      onClick={() => setEditing({ ...editing, joinOperator: op })}
                    >{op}</button>
                  ))}
                </div>
              )}
              <button className="btn-ghost text-xs" onClick={addTrigger}>+ Add Trigger</button>
            </div>
          </div>
          <div className="space-y-1.5">
            {editing.triggers.map((t, idx) => {
              const def = conditionDef(t.conditionId)
              const needsLevel = t.comparator === 'level_gte' || t.comparator === 'level_eq'
              return (
                <div key={idx} className="grid grid-cols-12 gap-1 items-center">
                  <select
                    className="input col-span-5 text-xs"
                    value={t.conditionId}
                    onChange={e => {
                      const conditionId = e.target.value
                      const nextDef = conditionDef(conditionId)
                      const patch: Partial<ConditionPredicate> = { conditionId }
                      if (!nextDef?.hasLevels && needsLevel) patch.comparator = 'has'
                      updateTrigger(idx, patch)
                    }}
                  >
                    {library.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                  <select className="input col-span-4 text-xs" value={t.comparator} onChange={e => updateTrigger(idx, { comparator: e.target.value as ConditionComparator })}>
                    <option value="has">{COMPARATOR_LABELS.has}</option>
                    <option value="not_has">{COMPARATOR_LABELS.not_has}</option>
                    {def?.hasLevels && <option value="level_gte">{COMPARATOR_LABELS.level_gte}</option>}
                    {def?.hasLevels && <option value="level_eq">{COMPARATOR_LABELS.level_eq}</option>}
                  </select>
                  {needsLevel && def?.hasLevels ? (
                    <input
                      className="input col-span-2 text-xs font-mono text-center"
                      type="number" min="1" max={def.maxLevel}
                      value={t.level ?? 1}
                      onChange={e => updateTrigger(idx, { level: parseInt(e.target.value) || 1 })}
                    />
                  ) : <div className="col-span-2" />}
                  <button className="col-span-1 text-ash-600 hover:text-crimson-400 text-sm text-center" onClick={() => removeTrigger(idx)}>✕</button>
                </div>
              )
            })}
          </div>
        </div>

        {/* Actions */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="section-title mb-0">Then…</p>
            <button className="btn-ghost text-xs" onClick={addAction}>+ Add Action</button>
          </div>
          <div className="space-y-1.5">
            {editing.actions.map((a, idx) => {
              const def = conditionDef(a.conditionId)
              // Only increment/decrement/set_level make sense against a leveled condition.
              const requiresLeveled = a.type === 'set_level' || a.type === 'increment_level' || a.type === 'decrement_level'
              const conditionOptions = requiresLeveled ? library.filter(d => d.hasLevels) : library
              const needsLevel = a.type === 'set_level' || (a.type === 'add' && def?.hasLevels)
              return (
                <div key={idx} className="grid grid-cols-12 gap-1 items-center">
                  <select
                    className="input col-span-5 text-xs"
                    value={a.type}
                    onChange={e => {
                      const type = e.target.value as ConditionActionType
                      const needsLeveled = type === 'set_level' || type === 'increment_level' || type === 'decrement_level'
                      const patch: Partial<ConditionEffectAction> = { type }
                      if (needsLeveled && !def?.hasLevels) {
                        patch.conditionId = library.find(d => d.hasLevels)?.id ?? a.conditionId
                      }
                      updateAction(idx, patch)
                    }}
                  >
                    {(Object.keys(ACTION_LABELS) as ConditionActionType[]).map(t => (
                      <option key={t} value={t}>{ACTION_LABELS[t]}</option>
                    ))}
                  </select>
                  <select className="input col-span-4 text-xs" value={a.conditionId} onChange={e => updateAction(idx, { conditionId: e.target.value })}>
                    {conditionOptions.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                  {needsLevel ? (
                    <input
                      className="input col-span-2 text-xs font-mono text-center"
                      type="number" min="1" max={def?.maxLevel}
                      value={a.level ?? 1}
                      onChange={e => updateAction(idx, { level: parseInt(e.target.value) || 1 })}
                    />
                  ) : <div className="col-span-2" />}
                  <button className="col-span-1 text-ash-600 hover:text-crimson-400 text-sm text-center" onClick={() => removeAction(idx)}>✕</button>
                </div>
              )
            })}
          </div>
        </div>

        {/* Live preview */}
        <div className="card-inner p-3">
          <p className="text-ash-500 text-xs font-display tracking-wider mb-1">Preview</p>
          <p className="text-ash-300 text-sm italic">{describeRule(editing, library)}</p>
        </div>

        {/* Convergence hint — catches the classic "forgot to clear the trigger" mistake before save */}
        {editing.triggers.length > 0 && editing.actions.length > 0 && !editing.triggers.some(t => editing.actions.some(a => a.conditionId === t.conditionId)) && (
          <p className="text-amber-500 text-xs">
            ⚠ None of this rule&apos;s actions change {editing.triggers.length > 1 ? 'any of its trigger conditions' : 'its trigger condition'}.
            If that condition stays true, this rule will re-apply every time conditions are edited on that combatant.
            Consider adding an action that removes or lowers the trigger condition.
          </p>
        )}

        <button
          className="btn-primary w-full"
          onClick={save}
          disabled={!editing.name || editing.triggers.length === 0 || editing.actions.length === 0}
        >
          Save Rule
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="section-title mb-0">Effect Rules</p>
        <button className="btn-ghost text-xs" onClick={() => { setEditing(blankRule(partyId, library)); setCreating(true) }}>+ New Rule</button>
      </div>

      {rules.length === 0 ? (
        <div className="card-inner p-6 text-center">
          <p className="text-ash-600 text-sm">No effect rules yet.</p>
          <p className="text-ash-600 text-xs mt-1">Rules let conditions interact — e.g. reaching a level triggers other conditions.</p>
        </div>
      ) : (
        <div className="space-y-1.5">
          {rules.map((r, idx) => (
            <div key={r.id} className="card-inner px-3 py-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`font-display text-sm truncate ${r.enabled ? 'text-ash-200' : 'text-ash-600'}`}>{r.name}</span>
                  {!r.enabled && <span className="text-ash-600 text-[10px] font-display tracking-wider">DISABLED</span>}
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button className="text-ash-600 hover:text-ash-400 text-xs px-1" onClick={() => move(r.id, 'up')} disabled={idx === 0}>▲</button>
                  <button className="text-ash-600 hover:text-ash-400 text-xs px-1" onClick={() => move(r.id, 'down')} disabled={idx === rules.length - 1}>▼</button>
                  <button className="text-ash-500 hover:text-ash-200 text-xs transition-colors" onClick={() => { setEditing(r); setCreating(false) }}>Edit</button>
                  <button className="text-ash-500 hover:text-crimson-400 text-xs transition-colors" onClick={() => remove(r.id)}>Delete</button>
                </div>
              </div>
              <p className="text-ash-600 text-xs mt-1 italic">{describeRule(r, library)}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
