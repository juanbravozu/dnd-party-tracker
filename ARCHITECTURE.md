# Architecture

This document describes how Tavern is put together: the runtime shape, the data model, the real-time sync strategy, and — in depth — the **multi-system** design that lets one app support D&D 5e and the Cosmere RPG (and more) without forking the DM tooling.

For a feature/usage overview see [README.md](README.md); for day-to-day conventions and "how do I add X" recipes see [CLAUDE.md](CLAUDE.md).

---

## 1. Runtime shape

Tavern is a **purely client-side SPA** — Vite + React 18 + TypeScript, no server of its own. All persistence and real-time fan-out go through **Firebase** directly from the browser:

- **Firestore** — the real-time database. Every live surface subscribes to document/collection snapshots; there is no polling and no custom backend.
- **Auth** — anonymous, email/password, and Google. Anonymous is the default landing state.
- **Storage** — map images and token images.
- **bcryptjs** — DM passwords are hashed client-side (an intentional trade-off for this low-stakes, group-of-friends use case).

Routing is React Router v6; all routes are declared in [src/App.tsx](src/App.tsx). Styling is a custom Tailwind v3 design system (dark "obsidian" theme) defined in [tailwind.config.js](tailwind.config.js) and [src/index.css](src/index.css).

```
Browser (React SPA)  ──subscribe/write──►  Firestore
        │                                     ▲
        └──────── Auth / Storage ─────────────┘
```

### Key modules

| Concern | File |
|---|---|
| All types, the `SYSTEMS` registry, system helpers, `blankCharacter` | [src/types/index.ts](src/types/index.ts) |
| All Firestore reads/writes | [src/lib/db.ts](src/lib/db.ts) |
| Firebase init (exports `db`, `auth`, `storage`, `googleProvider`) | [src/lib/firebase.ts](src/lib/firebase.ts) |
| Condition library + effect-rule engine | [src/lib/conditions.ts](src/lib/conditions.ts) |
| Auth context | [src/hooks/useAuth.tsx](src/hooks/useAuth.tsx) |
| Party real-time context (session, characters, members) | [src/hooks/useParty.tsx](src/hooks/useParty.tsx) |

---

## 2. Data model

Firestore collections (see the `## Firestore Data Model` section of [CLAUDE.md](CLAUDE.md) for the field-level breakdown):

```
parties/{partyId}            name, code, dmPasswordHash, system?, createdAt
  └── members/{userId}       role, displayName, joinedAt
characters/{characterId}     full Character shape (top-level, keyed by its own id)
sessions/{partyId}           shared real-time state (one doc per party, keyed by partyId)
encounters/{encounterId}
customConditions/{id}        party-scoped condition library
conditionRules/{id}          party-scoped condition-effect rules
notes/{noteId}
memberships/{userId}_{partyId}   denormalized copy of members, for getPartiesForUser()
tokenImages/{id}             DM token image pool
```

Two structural decisions worth knowing:

- **`sessions/{partyId}` is a single shared-state document.** Everything the DM controls live — initiative, combat mode, DM messages, map strokes, ping, tokens — lives on that one doc. All views subscribe to it via `useParty()`. This is deliberate: it keeps sync trivial and atomic. Only split it out if it approaches Firestore's 1 MB document limit.
- **`memberships` is a denormalized index.** Firestore can't do collection-group queries on the `members` subcollection without composite indexes, so `getPartiesForUser()` reads a flat `memberships` collection that mirrors each membership.

---

## 3. Real-time sync

`PartyProvider` ([src/hooks/useParty.tsx](src/hooks/useParty.tsx)) opens three Firestore subscriptions for a party — session, characters, members — and exposes them through `useParty()`. Every DM/General/player view is wrapped in this provider and re-renders automatically when any of those change.

Writes are plain calls into [src/lib/db.ts](src/lib/db.ts) (`updateCharacter`, `updateSession`, …). There is no local reducer or optimistic cache: a component writes its slice, Firestore echoes the change back through the subscription, and the UI updates. This is why each sheet component just patches its own field with `updateCharacter(id, { ...partial })`.

The **HP-sync effect** in [src/views/DMView.tsx](src/views/DMView.tsx) is the one place that reconciles two sources: it copies each player character's `hp` into the matching `session.initiative` entry so the tracker and General View stay current without the DM re-adding combatants.

---

## 4. Multi-system design (the important part)

Tavern supports multiple tabletop systems from a **single `Character` document shape** and **one set of DM tools**. Today: `dnd5e` and `cosmere`.

### 4.1 The universal-fields contract

The DM's shared tooling — `InitiativeTracker`, the HP-sync effect, `GeneralView`, `PartyOverview` — reads only a small **numeric subset** of `Character`:

```
name, hp {current, max, temp}, ac, initiative, speed, level
```

Every system keeps these populated, so **the DM tooling has no per-system branching** — it just relabels via the registry. For Cosmere the mapping is:

| Universal field | D&D 5e meaning | Cosmere meaning |
|---|---|---|
| `hp` | Hit Points | Health |
| `ac` | Armor Class | Physical Defense |
| `speed` | Speed (ft) | Movement |
| `level` | Class level | Level |
| `initiative` | Initiative | Initiative |

A Cosmere character's Health, Physical Defense, and Movement are literally stored in `hp` / `ac` / `speed`, so initiative order and HP tracking work unchanged.

### 4.2 System-specific data lives in a sub-object

All existing D&D fields stay on `Character` exactly as they were. Cosmere-only data lives on an **optional** `character.cosmere: CosmereData` (attributes, skills, Cognitive/Spiritual Defense, Deflect, Focus/Investiture, talents, goals, inventory, attacks, expertises, path, ancestry, …).

A Cosmere character still carries the D&D fields at their blank defaults (unused, hidden). This is intentional: it avoids making dozens of `Character` fields optional, which would ripple type-errors through every existing D&D component. The cost is a few unused fields per Cosmere doc; the benefit is that the entire D&D codebase compiles and runs untouched.

### 4.3 The `SYSTEMS` registry and helpers

`src/types/index.ts` holds the single source of truth:

```ts
export type GameSystem = 'dnd5e' | 'cosmere'

export const SYSTEMS: Record<GameSystem, SystemDefinition>
// each entry: { id, name, tagline, pill, labels: { hp, ac, speed, initiative, klass, level } }

export function partySystem(p?: { system?: GameSystem } | null): GameSystem      // ?? 'dnd5e'
export function characterSystem(c?: { system?: GameSystem } | null): GameSystem  // ?? 'dnd5e'
```

- `labels` drive every user-facing stat label so the same numeric field reads "AC" or "Phys. Def" depending on system.
- `pill` is a **literal Tailwind class string** for the system badge (Dashboard + JoinView). Like condition color swatches, it must stay literal so Tailwind's JIT emits the CSS.
- **Always resolve the system through `partySystem()` / `characterSystem()`**, never by reading `.system` directly. Missing `system` (legacy docs) resolves to `'dnd5e'`, which is what makes the "no migration" guarantee hold.

### 4.4 Legacy safety — no migration script

Existing parties and characters predate the `system` field. Nothing migrates them: the helpers default missing `system` to `'dnd5e'`, so every legacy party behaves exactly as before. New parties/characters are stamped with an explicit `system` at creation. Cosmere sheet components additionally read `{ ...blankCosmereData(), ...character.cosmere }`, so a Cosmere doc created before a later field was added still renders without controlled-input warnings.

### 4.5 Where rendering branches

Branching is on the **character's system**, not on who's viewing:

- **Character creation** — `blankCharacter(userId, partyId, system)` builds the D&D base and, when `system === 'cosmere'`, attaches `blankCosmereData()` + Cosmere universal defaults. `PlayerView.handleCreate` passes `partySystem(party)`.
- **Player sheet** — [src/views/PlayerView.tsx](src/views/PlayerView.tsx) picks the tab list, header, and body components from `characterSystem(character)`.
- **DM readonly modal** — [src/views/DMView.tsx](src/views/DMView.tsx) uses the same branch (`sheetTabsFor` + a system switch), all `readonly`. Because the sheet components accept `{ character, readonly? }` and write via `updateCharacter`, the DM modal reuses them for free.
- **DM/General stat blocks** — `PartyOverview` and `GeneralView` relabel via `SYSTEMS[...].labels` and swap the system-specific stat rows (D&D: AC/Pass.Perc/Speed/Init + spell-slot strip; Cosmere: the three Defenses + Deflect).
- **Shared, system-agnostic** — `HpAdjuster` and `NotesTab` are reused by both systems.

Component layout:

```
components/player/            D&D 5e tabs (CoreStats, Combat, Attacks, Spells, Features, Inventory, Notes, …)
components/player/cosmere/    Cosmere tabs (CosmereHeader, CosmereStatsTab, CosmereCombatTab,
                              CosmereAttacksTab, TalentsTab, GoalsTab, InventoryTab)
```

Both systems' Inventory tabs are built from two pieces shared across `components/player/` and `components/player/cosmere/`: `components/shared/EquipmentNotes.tsx` (freeform textarea bound to the universal `character.equipment` field) and `components/shared/InventoryList.tsx` (the structured `InventoryItem[]` CRUD list — `character.inventory` for D&D, `character.cosmere.inventory` for Cosmere). Each system keeps its own currency panel (D&D's cp/sp/ep/gp/pp, Cosmere's Marks) since the denominations don't overlap.

### 4.6 Cosmere sheet, at a glance

| Tab | Contents |
|---|---|
| Stats | Expertises list · six attributes in Physical/Cognitive/Spiritual pairs · attribute-linked skills (bonus = attribute + rank) · custom skills (player-defined, e.g. Radiant surges — same bonus math, freeform name + attribute picker) |
| Combat | Physical/Cognitive/Spiritual Defense (live-synced, see §4.8) · Deflect · Movement · Senses · Carry Capacity (Lift/Carry, manual, STR-table info button) · Recovery die · Focus & Investiture pools |
| Attacks | List of `{ name, bonus, dice, damageType, notes }` (reuses the shared `Attack` shape, stored on `cosmere.attacks`) |
| Talents | Path/ancestry talents (expandable list) |
| Goals | Multiple goals, each with a 3-step progress tracker (spell-slot-style pips) |
| Inventory | Marks (money) · quick notes (`character.equipment`) · item list `{ name, category, amount, value, weight, description? }` |
| Notes | Shared `NotesTab` |

Level (not Cosmere "tier") is the primary progression number and is stored on `character.level` so DM/General views show it. Cosmere has no Initiative stat, so the Combat tab doesn't surface `character.initiative` at all — the field still exists on `Character` (shared schema with D&D) but sits unused for Cosmere characters, same treatment as their other unused D&D defaults (§4.2).

### 4.8 Live-synced calculated fields

A handful of fields are formulas over other stats but still need to be a single stored, player-overridable number: D&D `initiative` (Dex mod), `passivePerception` (10 + Wis mod + prof if proficient), `spellSaveDC`/`spellAttackBonus` (prof bonus + spellcasting ability mod); Cosmere `ac`/`cognitiveDefense`/`spiritualDefense` (10 + the sum of their two linked attributes). `useLiveSyncField(computedValue, currentValue, onSync, enabled)` ([src/hooks/useLiveSyncField.ts](src/hooks/useLiveSyncField.ts)) keeps the stored field following the formula only while it hasn't been manually overridden — it resyncs when the source stat(s) change **and** the stored value still matches what the formula produced before that change; a manual edit that diverges is preserved indefinitely. All calls live in `PlayerView`'s `PlayerSheet`, the one place always mounted for the owning player regardless of active tab and never rendered `readonly`. Every other consumer (DM's `PartyOverview`, `GeneralView`) must read the stored field directly rather than recomputing the formula — recomputing ad hoc is exactly the bug this pattern replaced (D&D Initiative and Passive Perception used to be independently recalculated in `PartyOverview`, so the DM and the player saw different numbers for the same stat).

### 4.7 Adding another system

1. Extend the `GameSystem` union and add a `SYSTEMS` entry (labels + `pill`).
2. Define `FooData` + `blankFooData()`, add an optional `foo?: FooData` field to `Character`, and branch `blankCharacter()`.
3. Build sheet tabs under `components/player/<system>/`, keeping the universal fields populated.
4. Branch the tab set/components on `characterSystem()` in `PlayerView` and the `DMView` modal; relabel `PartyOverview` / `GeneralView` via `SYSTEMS[...].labels`.
5. Add the system to the Create Party `<select>` in `Landing.tsx`.

The DM combat tooling requires **no changes** as long as the new system keeps `hp` / `ac` / `initiative` / `speed` / `level` meaningful.

---

## 5. Auth & identity

Visiting the app signs the user in anonymously. Signing up with email or Google creates a **brand-new account** (a new UID) rather than upgrading the anonymous one — so any character created anonymously is orphaned, not migrated (a deliberate simplification). See the `## Auth Flow` section of [CLAUDE.md](CLAUDE.md).

Player URLs embed the Firebase UID (`/party/:code/player/:userId`) so they're stable and bookmarkable; role and uid are cached in `sessionStorage`/`localStorage` at join time so General/Map views can render correct back-links without re-querying.

---

## 6. Conditions engine

Conditions are more than a string list: `InitiativeEntry.conditions` is `ActiveCondition[]` (`{ conditionId, level? }`) resolved against a merged library of 15 built-in 5e conditions plus DM-authored `customConditions`. `conditionRules` let conditions cascade (e.g. reaching a level on one condition adds/bumps another) via `applyConditionRules` — an iterative fixpoint with clamping and a safety cap. Every write path that changes conditions must pipe the new array through `applyConditionRules(...)` before saving. Full details live in [CLAUDE.md](CLAUDE.md) and [src/lib/conditions.ts](src/lib/conditions.ts).

> The condition system is currently shared across systems (it's framed in 5e terms but the custom-condition + rule engine is generic). It is not yet system-scoped.

---

## 7. Maps

Map drawing coordinates are stored as **0–1 fractions** of canvas dimensions, not pixels, so a drawing renders identically on any screen. The pointer is a "ping" (one click → one Firestore write → clients animate expanding rings) — deliberately **not** a live mousemove tracker, to avoid prohibitive write rates. Tokens follow the same fractional-coordinate scheme. See [src/components/map/](src/components/map/) and the map notes in [CLAUDE.md](CLAUDE.md).

---

## 8. Invariants to preserve

- Resolve system via `partySystem()` / `characterSystem()`, never `.system` directly.
- Keep `hp` / `ac` / `initiative` / `speed` / `level` populated for **every** system — they are the DM-tooling contract.
- New system-specific fields go in the system sub-object (`cosmere`, …), not as new required top-level `Character` fields.
- `SYSTEMS[...].pill` and condition color swatches must stay literal Tailwind class strings.
- Route condition edits through `applyConditionRules(...)` before persisting.
- Keep shared real-time state on `sessions/{partyId}`; don't add mousemove→Firestore writes.
