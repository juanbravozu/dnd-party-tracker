import type {
  ActiveCondition,
  Condition,
  ConditionDefinition,
  ConditionEffectAction,
  ConditionPredicate,
  ConditionRule,
  CustomCondition,
} from '../types'
import { CONDITION_LABELS } from '../types'

// Fixed literal Tailwind class strings for the DM's color swatch picker.
// Must stay literal — Tailwind's JIT only generates CSS for strings it finds in source.
export const CONDITION_COLOR_SWATCHES: { label: string; value: string }[] = [
  { label: 'Ash', value: 'border-ash-500 text-ash-400' },
  { label: 'Arcane', value: 'border-arcane-400 text-arcane-400' },
  { label: 'Amber', value: 'border-amber-600 text-amber-500' },
  { label: 'Crimson', value: 'border-crimson-500 text-crimson-400' },
  { label: 'Amber Deep', value: 'border-amber-700 text-amber-600' },
  { label: 'Crimson Deep', value: 'border-crimson-600 text-crimson-500' },
  { label: 'Arcane Deep', value: 'border-arcane-500 text-arcane-400' },
  { label: 'Ash Deep', value: 'border-ash-600 text-ash-400' },
  { label: 'Jade', value: 'border-jade-600 text-jade-500' },
  { label: 'Crimson Dark', value: 'border-crimson-700 text-crimson-600' },
]

const FALLBACK_COLOR = 'border-ash-600 text-ash-400'

const BUILT_IN_COLORS: Record<Condition, string> = {
  blinded: 'border-ash-500 text-ash-400',
  charmed: 'border-arcane-400 text-arcane-400',
  deafened: 'border-ash-500 text-ash-400',
  exhaustion: 'border-amber-600 text-amber-500',
  frightened: 'border-crimson-500 text-crimson-400',
  grappled: 'border-amber-700 text-amber-600',
  incapacitated: 'border-crimson-600 text-crimson-500',
  invisible: 'border-arcane-500 text-arcane-400',
  paralyzed: 'border-crimson-600 text-crimson-500',
  petrified: 'border-ash-600 text-ash-400',
  poisoned: 'border-jade-600 text-jade-500',
  prone: 'border-amber-700 text-amber-600',
  restrained: 'border-amber-600 text-amber-500',
  stunned: 'border-crimson-500 text-crimson-400',
  unconscious: 'border-crimson-700 text-crimson-600',
}

export const BUILT_IN_CONDITIONS: ConditionDefinition[] = (Object.keys(CONDITION_LABELS) as Condition[]).map(id => ({
  id,
  name: CONDITION_LABELS[id],
  color: BUILT_IN_COLORS[id],
  hasLevels: id === 'exhaustion',
  maxLevel: id === 'exhaustion' ? 6 : undefined,
}))

export function mergeConditionLibrary(custom: CustomCondition[]): ConditionDefinition[] {
  return [...BUILT_IN_CONDITIONS, ...custom]
}

export function getConditionDef(conditionId: string, library: ConditionDefinition[]): ConditionDefinition | undefined {
  return library.find(d => d.id === conditionId)
}

export function getConditionColor(conditionId: string, library: ConditionDefinition[]): string {
  return getConditionDef(conditionId, library)?.color ?? FALLBACK_COLOR
}

// Back-compat shape migration only — no library knowledge. Old session docs store
// conditions as bare string keys (Condition[]); new shape is ActiveCondition[].
export function normalizeActiveConditions(raw: unknown[]): ActiveCondition[] {
  return raw
    .map((item): ActiveCondition | null => {
      if (typeof item === 'string') return { conditionId: item }
      if (item && typeof item === 'object' && 'conditionId' in item) return item as ActiveCondition
      return null
    })
    .filter((c): c is ActiveCondition => c !== null)
}

function hasConditionActive(conditions: ActiveCondition[], conditionId: string): boolean {
  return conditions.some(c => c.conditionId === conditionId)
}

function levelOf(conditions: ActiveCondition[], conditionId: string): number {
  const c = conditions.find(c => c.conditionId === conditionId)
  if (!c) return 0
  return c.level ?? 1
}

function evaluatePredicate(pred: ConditionPredicate, conditions: ActiveCondition[]): boolean {
  switch (pred.comparator) {
    case 'has': return hasConditionActive(conditions, pred.conditionId)
    case 'not_has': return !hasConditionActive(conditions, pred.conditionId)
    case 'level_gte': return levelOf(conditions, pred.conditionId) >= (pred.level ?? 0)
    case 'level_eq': return levelOf(conditions, pred.conditionId) === (pred.level ?? 0)
  }
}

function evaluateTriggers(rule: ConditionRule, conditions: ActiveCondition[]): boolean {
  if (rule.triggers.length === 0) return false
  return rule.joinOperator === 'AND'
    ? rule.triggers.every(p => evaluatePredicate(p, conditions))
    : rule.triggers.some(p => evaluatePredicate(p, conditions))
}

// Each action either returns the same array reference (no-op) or a new array —
// this reference equality is relied on by applyConditionRules to detect a no-change pass.
// Level-changing actions are clamped to the target condition's maxLevel (when known): without
// this, a rule like "IF Dread = 5 THEN +1 Exhaustion" that forgets to also clear Dread would
// increment Exhaustion without bound — both within a single pass (up to maxIterations) and,
// worse, again on every subsequent unrelated condition edit, since Dread never stops being 5.
// Clamping makes `increment_level` a no-op once the target is already at its cap, so the
// engine converges instead of re-compounding forever.
function applyAction(action: ConditionEffectAction, conditions: ActiveCondition[], library: ConditionDefinition[]): ActiveCondition[] {
  const idx = conditions.findIndex(c => c.conditionId === action.conditionId)
  const maxLevel = getConditionDef(action.conditionId, library)?.maxLevel

  switch (action.type) {
    case 'add': {
      if (idx >= 0) return conditions
      const level = maxLevel !== undefined ? Math.min(action.level ?? 1, maxLevel) : action.level ?? 1
      return [...conditions, { conditionId: action.conditionId, level }]
    }
    case 'remove': {
      if (idx < 0) return conditions
      return conditions.filter(c => c.conditionId !== action.conditionId)
    }
    case 'set_level': {
      const level = maxLevel !== undefined ? Math.min(action.level ?? 1, maxLevel) : action.level ?? 1
      if (idx < 0) return [...conditions, { conditionId: action.conditionId, level }]
      if (conditions[idx].level === level) return conditions
      return conditions.map((c, i) => i === idx ? { ...c, level } : c)
    }
    case 'increment_level': {
      // Absent condition: add at level 1, matching "gain a level" semantics.
      if (idx < 0) return [...conditions, { conditionId: action.conditionId, level: 1 }]
      const current = conditions[idx].level ?? 1
      const next = maxLevel !== undefined ? Math.min(current + 1, maxLevel) : current + 1
      if (next === current) return conditions
      return conditions.map((c, i) => i === idx ? { ...c, level: next } : c)
    }
    case 'decrement_level': {
      if (idx < 0) return conditions
      const next = (conditions[idx].level ?? 1) - 1
      if (next <= 0) return conditions.filter(c => c.conditionId !== action.conditionId)
      return conditions.map((c, i) => i === idx ? { ...c, level: next } : c)
    }
  }
}

// Iterative fixpoint: re-scan enabled rules top-to-bottom each pass, applying a
// satisfied rule's actions sequentially against the running state. Repeats until a
// full pass makes no change, or maxIterations is hit (safety cap for misconfigured
// rules whose own actions never falsify their trigger and whose target has no maxLevel
// to clamp against — e.g. a rule referencing a since-deleted custom condition).
export function applyConditionRules(
  conditions: ActiveCondition[],
  rules: ConditionRule[],
  library: ConditionDefinition[],
  maxIterations = 10
): ActiveCondition[] {
  let current = conditions
  const enabledRules = rules.filter(r => r.enabled)

  for (let i = 0; i < maxIterations; i++) {
    let changed = false
    for (const rule of enabledRules) {
      if (!evaluateTriggers(rule, current)) continue
      let next = current
      for (const action of rule.actions) next = applyAction(action, next, library)
      if (next !== current) {
        current = next
        changed = true
      }
    }
    if (!changed) return current
  }

  const stillSatisfied = enabledRules.filter(r => evaluateTriggers(r, current)).map(r => r.name)
  if (stillSatisfied.length > 0) {
    console.warn(
      `Condition rules did not converge after ${maxIterations} passes: ${stillSatisfied.join(', ')}. ` +
      `Check that each rule's own actions eventually make its trigger false.`
    )
  }
  return current
}

function describePredicate(pred: ConditionPredicate, library: ConditionDefinition[]): string {
  const name = getConditionDef(pred.conditionId, library)?.name ?? pred.conditionId
  switch (pred.comparator) {
    case 'has': return name
    case 'not_has': return `not ${name}`
    case 'level_gte': return `${name} ≥ ${pred.level ?? 0}`
    case 'level_eq': return `${name} = ${pred.level ?? 0}`
  }
}

function describeAction(action: ConditionEffectAction, library: ConditionDefinition[]): string {
  const name = getConditionDef(action.conditionId, library)?.name ?? action.conditionId
  switch (action.type) {
    case 'add': return `Add ${name}${action.level && action.level > 1 ? ` (Lv ${action.level})` : ''}`
    case 'remove': return `Remove ${name}`
    case 'set_level': return `Set ${name} to ${action.level ?? 1}`
    case 'increment_level': return `+1 ${name}`
    case 'decrement_level': return `-1 ${name}`
  }
}

export function describeRule(rule: ConditionRule, library: ConditionDefinition[]): string {
  if (rule.triggers.length === 0 || rule.actions.length === 0) return 'Incomplete rule'
  const joiner = rule.joinOperator === 'AND' ? ' AND ' : ' OR '
  const triggerText = rule.triggers.map(p => describePredicate(p, library)).join(joiner)
  const actionText = rule.actions.map(a => describeAction(a, library)).join(', ')
  return `IF ${triggerText} THEN ${actionText}`
}
