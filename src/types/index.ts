// ─── Game Systems ───────────────────────────────────────────────────────────

export type GameSystem = 'dnd5e' | 'cosmere'

export interface SystemDefinition {
  id: GameSystem
  name: string
  tagline: string
  // Literal Tailwind class string for the system's badge/pill (JIT needs it literal here).
  pill: string
  // Labels for the universal Character fields as shown across DM/General/player views.
  // The underlying numeric fields (hp/ac/speed/initiative/level) stay the same — only
  // their labels change per system.
  labels: {
    hp: string
    ac: string
    speed: string
    initiative: string
    klass: string   // "Class" / "Path"
    level: string   // "Level" / "Tier"
  }
}

export const SYSTEMS: Record<GameSystem, SystemDefinition> = {
  dnd5e: {
    id: 'dnd5e',
    name: 'D&D 5e',
    tagline: 'Dungeons & Dragons 5th Edition',
    pill: 'text-ember-400 bg-ember-500/10 border-ember-500/40',
    labels: { hp: 'HP', ac: 'AC', speed: 'Speed', initiative: 'Initiative', klass: 'Class', level: 'Level' },
  },
  cosmere: {
    id: 'cosmere',
    name: 'Cosmere RPG',
    tagline: 'Stormlight Archive',
    pill: 'text-arcane-400 bg-arcane-500/10 border-arcane-500/40',
    labels: { hp: 'Health', ac: 'Phys. Def', speed: 'Movement', initiative: 'Initiative', klass: 'Path', level: 'Level' },
  },
}

// Missing `system` (legacy content) always resolves to D&D 5e.
export function partySystem(p?: { system?: GameSystem } | null): GameSystem {
  return p?.system ?? 'dnd5e'
}

export function characterSystem(c?: { system?: GameSystem } | null): GameSystem {
  return c?.system ?? 'dnd5e'
}

// ─── Party & Members ────────────────────────────────────────────────────────

export interface Party {
  id: string
  name: string
  code: string
  dmPasswordHash: string
  system?: GameSystem   // absent ⇒ 'dnd5e' (legacy)
  createdAt: number
}

export interface Member {
  userId: string
  role: 'dm' | 'player'
  displayName: string
  joinedAt: number
}

// ─── Character Sheet (5e) ────────────────────────────────────────────────────

export type AbilityKey = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha'

export const ABILITY_LABELS: Record<AbilityKey, string> = {
  str: 'Strength',
  dex: 'Dexterity',
  con: 'Constitution',
  int: 'Intelligence',
  wis: 'Wisdom',
  cha: 'Charisma',
}

export type SkillKey =
  | 'acrobatics' | 'animalHandling' | 'arcana' | 'athletics'
  | 'deception' | 'history' | 'insight' | 'intimidation'
  | 'investigation' | 'medicine' | 'nature' | 'perception'
  | 'performance' | 'persuasion' | 'religion' | 'sleightOfHand'
  | 'stealth' | 'survival'

export const SKILL_ABILITY: Record<SkillKey, AbilityKey> = {
  acrobatics: 'dex', animalHandling: 'wis', arcana: 'int', athletics: 'str',
  deception: 'cha', history: 'int', insight: 'wis', intimidation: 'cha',
  investigation: 'int', medicine: 'wis', nature: 'int', perception: 'wis',
  performance: 'cha', persuasion: 'cha', religion: 'int', sleightOfHand: 'dex',
  stealth: 'dex', survival: 'wis',
}

export const SKILL_LABELS: Record<SkillKey, string> = {
  acrobatics: 'Acrobatics', animalHandling: 'Animal Handling', arcana: 'Arcana',
  athletics: 'Athletics', deception: 'Deception', history: 'History',
  insight: 'Insight', intimidation: 'Intimidation', investigation: 'Investigation',
  medicine: 'Medicine', nature: 'Nature', perception: 'Perception',
  performance: 'Performance', persuasion: 'Persuasion', religion: 'Religion',
  sleightOfHand: 'Sleight of Hand', stealth: 'Stealth', survival: 'Survival',
}

export interface SpellSlotLevel {
  max: number
  used: number
}

export interface Attack {
  id: string
  name: string
  bonus: string
  damage: string
  damageType: string
  notes: string
}

export type SpellSchool =
  | 'abjuration' | 'conjuration' | 'divination' | 'enchantment'
  | 'evocation' | 'illusion' | 'necromancy' | 'transmutation'

export interface Spell {
  id: string
  name: string
  level: number          // 0 = cantrip
  school: SpellSchool
  castingTime: string    // e.g. "1 action", "1 bonus action", "1 reaction"
  range: string          // e.g. "60 ft", "Self", "Touch"
  components: string     // e.g. "V, S, M (a pinch of dust)"
  duration: string       // e.g. "Instantaneous", "1 minute", "Concentration, up to 1 hour"
  description: string
  damage: string         // optional, e.g. "8d6 fire"
  saveType: string       // optional, e.g. "DEX", "CON"
  ritual: boolean
  concentration: boolean
  prepared: boolean
}

export interface Feature {
  id: string
  name: string
  source: string
  description: string
}

export interface ClassEntry {
  class: string
  subclass: string
  level: number
  hitDie: string
}

// ─── Cosmere RPG (Stormlight Archive) ────────────────────────────────────────

export type CosmereAttrKey =
  | 'strength' | 'speed' | 'intellect' | 'willpower' | 'awareness' | 'presence'

export const COSMERE_ATTR_LABELS: Record<CosmereAttrKey, string> = {
  strength: 'Strength', speed: 'Speed', intellect: 'Intellect',
  willpower: 'Willpower', awareness: 'Awareness', presence: 'Presence',
}

export const COSMERE_ATTR_SHORT_LABELS: Record<CosmereAttrKey, string> = {
  strength: 'STR', speed: 'SPD', intellect: 'INT',
  willpower: 'WIL', awareness: 'AWR', presence: 'PRS',
}

// Attributes are organized into three paired groups.
export const COSMERE_ATTR_GROUPS: { label: string; attrs: CosmereAttrKey[] }[] = [
  { label: 'Physical', attrs: ['strength', 'speed'] },
  { label: 'Cognitive', attrs: ['intellect', 'willpower'] },
  { label: 'Spiritual', attrs: ['awareness', 'presence'] },
]

export type CosmereSkillKey =
  | 'athletics' | 'heavyWeaponry'
  | 'agility' | 'lightWeaponry' | 'stealth' | 'thievery'
  | 'crafting' | 'deduction' | 'lore' | 'medicine'
  | 'discipline' | 'intimidation'
  | 'insight' | 'perception' | 'survival'
  | 'deception' | 'leadership' | 'persuasion'

export const COSMERE_SKILL_LABELS: Record<CosmereSkillKey, string> = {
  athletics: 'Athletics', heavyWeaponry: 'Heavy Weaponry',
  agility: 'Agility', lightWeaponry: 'Light Weaponry', stealth: 'Stealth', thievery: 'Thievery',
  crafting: 'Crafting', deduction: 'Deduction', lore: 'Lore', medicine: 'Medicine',
  discipline: 'Discipline', intimidation: 'Intimidation',
  insight: 'Insight', perception: 'Perception', survival: 'Survival',
  deception: 'Deception', leadership: 'Leadership', persuasion: 'Persuasion',
}

// Each skill is linked to one attribute (its bonus = attribute value + skill rank).
export const COSMERE_SKILL_ATTR: Record<CosmereSkillKey, CosmereAttrKey> = {
  athletics: 'strength', heavyWeaponry: 'strength',
  agility: 'speed', lightWeaponry: 'speed', stealth: 'speed', thievery: 'speed',
  crafting: 'intellect', deduction: 'intellect', lore: 'intellect', medicine: 'intellect',
  discipline: 'willpower', intimidation: 'willpower',
  insight: 'awareness', perception: 'awareness', survival: 'awareness',
  deception: 'presence', leadership: 'presence', persuasion: 'presence',
}

// Player-defined skills (e.g. Radiant surges unlocked by a Path) — same bonus math as
// built-in skills (attributes[attr] + rank), but with a freeform name and no fixed key.
export interface CosmereCustomSkill {
  id: string
  name: string
  attr: CosmereAttrKey
  rank: number
}

export interface CosmereTalent {
  id: string
  name: string
  source: string        // Heroic/Radiant Path, Ancestry, etc.
  description: string
}

// A goal with a 3-step progress tracker (rendered like spell-slot pips).
export interface CosmereGoal {
  id: string
  text: string
  progress: number      // 0..3
}

// Shared inventory item shape — used by both D&D's Character.inventory and Cosmere's
// CosmereData.inventory. `description` is optional and rendered as a collapsible, same
// treatment as Feature/Talent descriptions.
export interface InventoryItem {
  id: string
  name: string          // only required field
  category: string
  amount: number
  value: number         // in the system's currency (marks for Cosmere)
  weight: number
  description?: string
}

export interface CosmereData {
  // Identity — Level lives on Character.level (more relevant than tier for play)
  path: string          // Heroic Path — replaces "class"
  ancestry: string      // replaces "race"
  purpose: string
  obstacle: string

  // Core stats
  attributes: Record<CosmereAttrKey, number>   // typically 0..8
  skills: Record<CosmereSkillKey, number>      // ranks, typically 0..5
  customSkills: CosmereCustomSkill[]           // player-defined skills, e.g. Radiant surges
  expertises: string[]                         // list of expertise names

  // Defenses — physicalDefense = Character.ac (shared with DM combat tools)
  cognitiveDefense: number
  spiritualDefense: number
  deflect: number

  // Resources
  focus: { current: number; max: number }
  investiture: { current: number; max: number }
  recoveryDie: string   // e.g. 'd6'
  senses: number

  // Carry capacity — manual, STR-based lookup table (not auto-calculated); replaces the
  // Initiative stat in Cosmere's Combat tab, which doesn't use initiative.
  carryCapacity: { lift: number; carry: number }   // kg

  // Lists
  talents: CosmereTalent[]
  goals: CosmereGoal[]
  attacks: Attack[]     // reuses the shared Attack shape
  inventory: InventoryItem[]
  marks: number         // money
}

export function blankCosmereData(): CosmereData {
  const zeroAttrs = Object.fromEntries(
    (Object.keys(COSMERE_ATTR_LABELS) as CosmereAttrKey[]).map(k => [k, 0])
  ) as Record<CosmereAttrKey, number>
  const zeroSkills = Object.fromEntries(
    (Object.keys(COSMERE_SKILL_LABELS) as CosmereSkillKey[]).map(k => [k, 0])
  ) as Record<CosmereSkillKey, number>
  return {
    path: '', ancestry: '', purpose: '', obstacle: '',
    attributes: zeroAttrs,
    skills: zeroSkills,
    customSkills: [],
    expertises: [],
    cognitiveDefense: 10, spiritualDefense: 10, deflect: 0,
    focus: { current: 2, max: 2 },
    investiture: { current: 0, max: 0 },
    recoveryDie: 'd6', senses: 0,
    carryCapacity: { lift: 45, carry: 22.5 },   // matches the STR-0 row of the lookup table
    talents: [], goals: [], attacks: [], inventory: [], marks: 0,
  }
}

export interface Character {
  id: string
  userId: string
  partyId?: string             // absent ⇒ unassigned (created outside a party, in the user's library)
  system?: GameSystem          // absent ⇒ 'dnd5e' (legacy)
  cosmere?: CosmereData        // present only for Cosmere characters

  // Identity
  name: string
  // Legacy single-class fields kept for backward compat; classes[] is source of truth when non-empty
  class: string
  subclass: string
  level: number          // total level (sum of classes[].level, or legacy level)
  classes: ClassEntry[]  // multiclassing support; empty means use legacy class/subclass/level
  race: string
  background: string
  alignment: string
  experiencePoints: number

  // Core stats
  hp: { current: number; max: number; temp: number }
  ac: number
  speed: number
  initiative: number
  proficiencyBonus: number
  passivePerception: number
  inspiration: boolean

  // Abilities
  abilityScores: Record<AbilityKey, number>
  savingThrowProficiencies: Record<AbilityKey, boolean>
  skillProficiencies: Record<SkillKey, boolean>
  skillExpertise: Record<SkillKey, boolean>

  // Combat
  hitDice: { total: number; remaining: number; die: string }
  deathSaves: { successes: number; failures: number }
  attacks: Attack[]

  // Spells
  spellcastingAbility: AbilityKey | ''
  spellSaveDC: number
  spellAttackBonus: number
  spellSlots: Record<`level${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9}`, SpellSlotLevel>
  spells: Spell[]

  // Inventory & Features
  features: Feature[]
  equipment: string      // freeform "small things not worth a full entry" notes — shared by both systems
  currency: { cp: number; sp: number; ep: number; gp: number; pp: number }
  inventory: InventoryItem[]   // structured item list — D&D's counterpart to cosmere.inventory

  // Notes
  notes: string
  backstory: string

  // Map token
  tokenImageUrl?: string
  tokenColor?: string

  updatedAt: number
}

// ─── Session / Combat ────────────────────────────────────────────────────────

export type Condition =
  | 'blinded' | 'charmed' | 'deafened' | 'exhaustion'
  | 'frightened' | 'grappled' | 'incapacitated' | 'invisible'
  | 'paralyzed' | 'petrified' | 'poisoned' | 'prone'
  | 'restrained' | 'stunned' | 'unconscious'

export const CONDITION_LABELS: Record<Condition, string> = {
  blinded: 'Blinded', charmed: 'Charmed', deafened: 'Deafened',
  exhaustion: 'Exhaustion', frightened: 'Frightened', grappled: 'Grappled',
  incapacitated: 'Incapacitated', invisible: 'Invisible', paralyzed: 'Paralyzed',
  petrified: 'Petrified', poisoned: 'Poisoned', prone: 'Prone',
  restrained: 'Restrained', stunned: 'Stunned', unconscious: 'Unconscious',
}

export interface InitiativeEntry {
  id: string
  type: 'player' | 'creature'
  characterId?: string   // if player
  name: string
  hp: { current: number; max: number }
  ac: number
  initiative: number
  conditions: ActiveCondition[]
  visible: boolean       // DM toggle — creatures hidden by default
  deathSaves: { successes: number; failures: number }
}

// ─── Conditions (built-in + custom) ─────────────────────────────────────────

export interface ConditionDefinition {
  id: string              // built-in: same key as legacy Condition; custom: Firestore doc id
  name: string
  color: string            // one of a fixed literal Tailwind class-string enum — never freeform
  hasLevels: boolean
  maxLevel?: number         // required if hasLevels
  description?: string
}

export interface CustomCondition extends ConditionDefinition {
  partyId: string
  createdAt: number
}

export interface ActiveCondition {
  conditionId: string      // references a ConditionDefinition.id (built-in or custom)
  level?: number           // 1..maxLevel; treat as `level ?? 1` when reading a hasLevels condition
}

export type ConditionComparator = 'has' | 'not_has' | 'level_gte' | 'level_eq'

export interface ConditionPredicate {
  conditionId: string
  comparator: ConditionComparator
  level?: number           // required for level_gte / level_eq
}

export type ConditionActionType = 'add' | 'remove' | 'set_level' | 'increment_level' | 'decrement_level'

export interface ConditionEffectAction {
  type: ConditionActionType
  conditionId: string
  level?: number           // for set_level (target), or add (initial level, default 1)
}

export interface ConditionRule {
  id: string
  partyId: string
  name: string
  enabled: boolean
  joinOperator: 'AND' | 'OR'   // flat list — applies across all triggers
  triggers: ConditionPredicate[]
  actions: ConditionEffectAction[]
  createdAt: number
}

// ─── Map ─────────────────────────────────────────────────────────────────────

export type DrawTool = 'hand' | 'pointer' | 'pen' | 'line' | 'rect' | 'circle' | 'eraser' | 'token'

export const PALETTE: { name: string; color: string }[] = [
  { name: 'White',  color: '#f1f0ee' },
  { name: 'Red',    color: '#ef4444' },
  { name: 'Orange', color: '#f97316' },
  { name: 'Yellow', color: '#eab308' },
  { name: 'Cyan',   color: '#22d3ee' },
  { name: 'Black',  color: '#0a0a0f' },
]

// Default colors cycled for player tokens when no image is set
export const TOKEN_DEFAULT_COLORS = [
  '#6366f1', '#ec4899', '#14b8a6', '#f59e0b', '#8b5cf6', '#10b981', '#ef4444', '#3b82f6',
]

// All coordinates are 0–1 fractions of canvas dimensions
export interface StrokePoint { x: number; y: number }

export interface MapStroke {
  id: string
  tool: 'pen' | 'line' | 'rect' | 'circle'
  points: StrokePoint[]   // pen: all points; shapes: [start, end]
  color: string
  width: number           // 2 | 5 | 10
}

export interface MapPing {
  x: number
  y: number
  id: string      // unique per ping so players can animate each one
  sentAt: number  // timestamp — clients auto-clear after ~3s
}

export interface MapImage {
  id: string
  name: string
  url: string             // Firebase Storage download URL
  uploadedAt: number
}

// All coords/size are 0–1 fractions of canvas dimensions
export interface MapToken {
  id: string
  ownerId: string          // userId for players, DM's userId for DM-created tokens
  ownerType: 'player' | 'dm'
  label: string
  imageUrl: string | null  // null → render default color + initial
  defaultColor: string     // hex, used when imageUrl is null
  x: number
  y: number
  size: number             // radius as fraction of min(canvasW, canvasH). Default 0.04
  hidden: boolean          // DM hides from players; DM sees dimmed
  initiativeEntryId: string | null
  mapId: string
}

export interface DmTokenImage {
  id: string
  partyId: string
  name: string
  url: string
  uploadedAt: number
}

export interface Session {
  id: string
  partyId: string
  active: boolean
  combatMode: boolean
  currentTurn: number
  round: number
  initiative: InitiativeEntry[]
  dmMessage: string
  dmMessageVisible: boolean
  // Map state
  maps: MapImage[]
  activeMapId: string
  strokes: MapStroke[]
  ping: MapPing | null    // null = no active ping
  tokens: MapToken[]
  updatedAt: number
}

// ─── Encounters ──────────────────────────────────────────────────────────────

export interface EncounterCreature {
  id: string
  name: string
  maxHp: number
  ac: number
  initiativeBonus: number
  type: string
  quantity: number
}

export interface Encounter {
  id: string
  partyId: string
  name: string
  description: string
  creatures: EncounterCreature[]
  createdAt: number
}

// ─── Notes ───────────────────────────────────────────────────────────────────

// ownerType 'character' = player note (scoped to their character)
// ownerType 'dm'        = DM note (scoped to the party, only visible to DM)
export interface NoteEntry {
  id: string
  ownerId: string       // characterId for players, userId for DM
  ownerType: 'character' | 'dm'
  partyId: string
  title: string
  content: string       // raw markdown
  createdAt: number
  updatedAt: number
}

export type NoteSort = 'createdAt' | 'updatedAt' | 'title'

// ─── Helpers ─────────────────────────────────────────────────────────────────

export function abilityModifier(score: number): number {
  return Math.floor((score - 10) / 2)
}

export function formatModifier(mod: number): string {
  return mod >= 0 ? `+${mod}` : `${mod}`
}

export function blankCharacter(
  userId: string,
  partyId?: string,
  system: GameSystem = 'dnd5e',
): Omit<Character, 'id'> {
  const emptySlot = { max: 0, used: 0 }
  // Base carries the full D&D shape so every existing component keeps compiling;
  // for Cosmere the unused 5e fields simply sit at their blank defaults while the
  // Cosmere-specific data lives on `cosmere`.
  // partyId omitted (undefined) ⇒ character starts in the user's library, unassigned to any party.
  const base: Omit<Character, 'id'> = {
    userId, system,
    // Firestore rejects explicit `undefined` field values, so omit the key entirely when unassigned.
    ...(partyId ? { partyId } : {}),
    name: '', class: '', subclass: '', classes: [], race: '', background: '',
    alignment: '', level: 1, experiencePoints: 0,
    hp: { current: 0, max: 0, temp: 0 },
    ac: 10, speed: 30, initiative: 0, proficiencyBonus: 2,
    passivePerception: 10, inspiration: false,
    abilityScores: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    savingThrowProficiencies: { str: false, dex: false, con: false, int: false, wis: false, cha: false },
    skillProficiencies: {
      acrobatics: false, animalHandling: false, arcana: false, athletics: false,
      deception: false, history: false, insight: false, intimidation: false,
      investigation: false, medicine: false, nature: false, perception: false,
      performance: false, persuasion: false, religion: false, sleightOfHand: false,
      stealth: false, survival: false,
    },
    skillExpertise: {
      acrobatics: false, animalHandling: false, arcana: false, athletics: false,
      deception: false, history: false, insight: false, intimidation: false,
      investigation: false, medicine: false, nature: false, perception: false,
      performance: false, persuasion: false, religion: false, sleightOfHand: false,
      stealth: false, survival: false,
    },
    hitDice: { total: 1, remaining: 1, die: 'd8' },
    deathSaves: { successes: 0, failures: 0 },
    attacks: [],
    spellcastingAbility: '',
    spellSaveDC: 0, spellAttackBonus: 0,
    spellSlots: {
      level1: emptySlot, level2: emptySlot, level3: emptySlot,
      level4: emptySlot, level5: emptySlot, level6: emptySlot,
      level7: emptySlot, level8: emptySlot, level9: emptySlot,
    },
    spells: [],
    features: [], equipment: '',
    currency: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 },
    inventory: [],
    notes: '', backstory: '',
    updatedAt: Date.now(),
  }

  if (system === 'cosmere') {
    return {
      ...base,
      // Cosmere-appropriate universal defaults (Physical Defense = ac, Movement = speed)
      ac: 10, speed: 25, proficiencyBonus: 0, passivePerception: 0,
      cosmere: blankCosmereData(),
    }
  }

  return base
}
