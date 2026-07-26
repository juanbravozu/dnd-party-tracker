# Tavern — TTRPG Companion

A real-time tabletop-RPG companion web app for groups. Players manage character sheets on their phones, the DM runs encounters and shares maps, and a shared General View displays live HP and initiative on a table screen.

**Multi-system:** each party is created under a game system (`dnd5e` or `cosmere`). Character sheets render system-specific stats/tabs; the DM's shared tools (initiative, HP, maps, conditions, encounters) are system-agnostic. See the "Multi-system support" design decision below and `ARCHITECTURE.md` for the full model.

## Tech Stack

- **Vite + React 18 + TypeScript** — no Next.js, purely client-side SPA
- **Firebase** — Firestore (real-time DB), Auth (email, Google, anonymous), Storage (map and token images)
- **Tailwind CSS v3** — custom design system, dark obsidian theme
- **React Router v6** — client-side routing
- **bcryptjs** — DM password hashing (client-side, intentional for this use case)

## Running the Project

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # outputs to dist/
npm run lint      # eslint src
npm test          # vitest (watch mode); npm run test:run for a single pass, npm run coverage for coverage
```

Environment variables go in `.env.local` (copy from `.env.example`). All vars are prefixed `VITE_FIREBASE_`.

## Project Structure

```
src/
├── App.tsx                          # Router — all routes defined here
├── main.tsx                         # Entry point
├── index.css                        # Global styles + Tailwind + prose-dnd markdown styles
├── types/
│   └── index.ts                     # ALL TypeScript types and interfaces (read this first)
├── lib/
│   ├── firebase.ts                  # Firebase app init — exports db, auth, storage, googleProvider
│   ├── db.ts                        # All Firestore read/write functions
│   └── conditions.ts                # Built-in condition library, color swatches, and the condition-effect rule engine
├── hooks/
│   ├── useAuth.tsx                  # Auth context — email, Google, anonymous sign-in, sign-out
│   ├── useParty.tsx                 # Party context — real-time session, characters, members
│   ├── useToast.tsx                 # Toast/notification context — showToast(), dismissToast(), auto-dismiss timers
│   └── useLiveSyncField.ts          # Keeps a stored field synced to a computed value until manually overridden
├── views/
│   ├── Landing.tsx                  # Auth screen (anon) + party dashboard (signed in)
│   ├── JoinView.tsx                 # Join a party by code, role selection
│   ├── PlayerView.tsx               # Full character sheet
│   ├── DMView.tsx                   # DM dashboard — party overview, initiative, encounters, conditions, notes
│   ├── GeneralView.tsx              # Shared table display — HP, initiative, DM messages
│   └── MapView.tsx                  # Shared map — DM draws, players view
└── components/
    ├── dm/
    │   ├── ConditionSelector.tsx    # Add/remove/level conditions on one combatant, from the merged built-in + custom library
    │   ├── ConditionManager.tsx     # DM panel: CRUD for custom conditions and condition-effect rules (triggers/actions)
    │   ├── EncounterManager.tsx     # CRUD for pre-built encounters
    │   ├── InitiativeTracker.tsx    # Full combat tracker with turn management
    │   └── PartyOverview.tsx        # HP/AC/spell slot strip for all party members; conditions editable inline
    ├── map/
    │   ├── MapCanvas.tsx            # HTML5 canvas — renders image, strokes, ping animation, tokens (incl. active-turn pulse)
    │   ├── DmToolbar.tsx            # Tool picker (hand/ping/draw/eraser/token), palette, width, panel toggles, clear
    │   ├── DmMapsPanel.tsx          # DM side panel: map list, switch active map, upload new map
    │   ├── DmTokensPanel.tsx        # DM side panel: place new token (color or pooled image), upload to token image pool, hide-all toggle
    │   ├── TokenControlPanel.tsx    # Floating panel for a selected token: rename, resize, link to initiative, hide, delete
    │   └── MapInitiativePanel.tsx   # Collapsible initiative sidebar on the map view — turn order, HP, next/prev turn
    ├── notes/
    │   ├── MarkdownEditor.tsx       # Textarea + formatting toolbar + edit/preview toggle
    │   ├── MarkdownRenderer.tsx     # Zero-dependency markdown → HTML parser
    │   └── NotesList.tsx            # Entry list with sort, delete confirmation, inline editor
    ├── player/                     # D&D 5e sheet tabs (also reused readonly in the DM modal)
    │   ├── AttacksTab.tsx           # Attack list with stable form state
    │   ├── CharacterHeader.tsx      # Name, class (multiclass), race, alignment, XP
    │   ├── CombatTab.tsx            # AC, speed, initiative, hit dice
    │   ├── CoreStatsTab.tsx         # Ability scores, saving throws, skills
    │   ├── DeathSaves.tsx           # Death save tracker (shown only at 0 HP)
    │   ├── FeaturesTab.tsx          # Features/traits
    │   ├── HpAdjuster.tsx           # HP bar + damage/heal/temp HP adjuster (system-agnostic, reused by Cosmere)
    │   ├── InventoryTab.tsx         # Currency, quick notes (equipment field), structured item list
    │   ├── NotesTab.tsx             # Private notes (NotesList) + backstory field (system-agnostic, reused by Cosmere)
    │   ├── SpellsTab.tsx            # Spell slots + full spell list with school/level filtering
    │   └── cosmere/                 # Cosmere RPG sheet tabs (rendered when characterSystem() === 'cosmere')
    │       ├── CosmereHeader.tsx        # Name, Path, Ancestry, Level, Purpose, Obstacle
    │       ├── CosmereStatsTab.tsx      # Expertises, attributes (3 pairs), attribute-linked skills, custom skills (Radiant surges)
    │       ├── CosmereCombatTab.tsx     # Phys/Cog/Spir Defense + Deflect, Movement, Senses, Carry Capacity, Recovery die, Focus/Investiture
    │       ├── CosmereAttacksTab.tsx    # Attack list (reuses the Attack shape), stored on cosmere.attacks
    │       ├── TalentsTab.tsx           # Path/ancestry talents (Feature-style expandable list)
    │       ├── GoalsTab.tsx             # Goals, each with a 3-step progress tracker (spell-slot-style pips)
    │       └── InventoryTab.tsx         # Marks (money), quick notes (equipment field), structured item list
    └── shared/
        ├── AccountMenu.tsx          # Avatar dropdown — account info, My Parties, sign out
        ├── EquipmentNotes.tsx       # Freeform textarea bound to character.equipment — shared by both systems' Inventory tabs
        ├── HpBar.tsx                # Reusable HP bar component
        ├── InfoButton.tsx           # Small "?" corner button — pops a persistent info toast explaining a calculated/manual field
        ├── InventoryList.tsx        # Shared structured item CRUD list (name/category/amount/value/weight/description), used by both systems' Inventory tabs
        ├── NumInput.tsx             # Controlled number input allowing an empty intermediate state while typing
        └── Toast.tsx                # ToastViewport — renders active toasts grouped by position (rendered by ToastProvider)
```

## Routes

| Path | View | Access |
|---|---|---|
| `/` | Landing | Anyone — auth gate for anonymous users |
| `/party/:code/join` | JoinView | Anyone with the party code |
| `/party/:code/player/:userId` | PlayerView | Player (redirects to `/` if signed out) |
| `/party/:code/dm` | DMView | DM (redirects to `/` if signed out) |
| `/party/:code/general` | GeneralView | Anyone — read-only shared display |
| `/party/:code/map` | MapView | Anyone — DM gets toolbar, players view-only |

## Firestore Data Model

```
parties/{partyId}
  ├── name, code (6-char uppercase), dmPasswordHash, system? ('dnd5e'|'cosmere'), createdAt
  └── members/{userId}
        └── role ('dm'|'player'), displayName, joinedAt

characters/{characterId}            ← top-level, NOT subcollection
  └── (full Character shape — see types/index.ts)
      system? ('dnd5e'|'cosmere'), cosmere? (CosmereData — present only for Cosmere characters)

sessions/{partyId}                  ← one per party, keyed by partyId
  ├── active, combatMode, currentTurn, round
  ├── initiative: InitiativeEntry[]
  ├── dmMessage, dmMessageVisible
  ├── maps: MapImage[], activeMapId
  ├── strokes: MapStroke[]
  ├── ping: MapPing | null
  └── tokens: MapToken[]           # {id, ownerId, ownerType, label, imageUrl, defaultColor, x, y, size, hidden, initiativeEntryId, mapId} — 0–1 fractional coords, same scheme as strokes

encounters/{encounterId}
  └── partyId, name, description, creatures: EncounterCreature[]

customConditions/{conditionId}      ← DM-created, party-scoped condition library
  └── partyId, name, color, hasLevels, maxLevel?, description?, createdAt

conditionRules/{ruleId}             ← DM-created, party-scoped condition-effect rules
  └── partyId, name, enabled, joinOperator ('AND'|'OR'), triggers: ConditionPredicate[],
      actions: ConditionEffectAction[], createdAt

notes/{noteId}
  └── ownerId, ownerType, partyId, title, content, createdAt, updatedAt

memberships/{userId}_{partyId}      ← denormalized for getPartiesForUser()
  └── userId, partyId, role, displayName, joinedAt

tokenImages/{imageId}                ← DM's reusable token-image pool
  └── partyId, name, url, uploadedAt
```

## Firebase Storage

```
maps/{partyId}/{imageId}.{ext}
tokens/dm/{partyId}/{imageId}.{ext}
```

CORS must be configured on the bucket for localhost and production domains via `gsutil cors set cors.json gs://your-bucket`. See README for the cors.json format.

## Key Design Decisions

**Multi-system support (`dnd5e` | `cosmere`)** — A party is created under a `GameSystem`, fixed for its lifetime. The full model is documented in `ARCHITECTURE.md`; the essentials:
  - **Universal-fields contract.** The DM's combat tools (`InitiativeTracker`, the HP-sync effect in `DMView`, `GeneralView`, `PartyOverview`) read only a small numeric subset of `Character`: `name`, `hp {current,max,temp}`, `ac`, `initiative`, `speed`, `level`. Every system keeps these populated, so those tools need **no per-system branching** — only labels change (from the `SYSTEMS` registry in `types/index.ts`). For Cosmere, Health→`hp`, Physical Defense→`ac`, Movement→`speed`, Level→`level`, so a Cosmere character's numbers flow through the DM tools unchanged.
  - **System-specific stats live in a sub-object.** All existing D&D fields stay on `Character` as-is; Cosmere-only data lives on optional `character.cosmere: CosmereData` (attributes, skills, the other two Defenses, Deflect, Focus/Investiture, talents, goals, inventory, attacks, etc.). Cosmere characters carry harmless blank D&D defaults for the unused 5e fields — this avoids making dozens of fields optional and breaking every existing component.
  - **Legacy = D&D, with no migration.** Missing `system` always resolves to `'dnd5e'` via `partySystem()` / `characterSystem()` (in `types/index.ts`). Never read `party.system` / `character.system` directly for logic — use these helpers so legacy docs keep working.
  - **Rendering branches on system, not the DM.** `PlayerView` and the `DMView` sheet modal pick the tab set + components from `characterSystem(character)`; the D&D tabs live in `components/player/`, the Cosmere tabs in `components/player/cosmere/`. `HpAdjuster` and `NotesTab` are system-agnostic and shared. Cosmere components read `{ ...blankCosmereData(), ...character.cosmere }` so partial/legacy Cosmere docs never trigger controlled-input warnings.
  - **`blankCharacter(userId, partyId, system)`** builds the D&D base and, for Cosmere, attaches `blankCosmereData()` and Cosmere-appropriate universal defaults. Pass the party's system in (via `partySystem(party)`) when creating a character.
  - **`SYSTEMS[id].pill`** is the one source of truth for the system badge's Tailwind classes (used in `Landing` dashboard + `JoinView`). Like condition color swatches, it must stay a literal class string for Tailwind's JIT.

**Coordinate system for map drawings** — All stroke points are stored as 0–1 fractions of canvas dimensions, not pixels. This means drawings render identically on any screen size. Multiply by `canvas.width` / `canvas.height` when drawing.

**Session document as shared state** — Everything the DM controls in real time (initiative, combat mode, DM messages, map strokes, ping) lives on the single `sessions/{partyId}` document. All views subscribe to this via `useParty()`. Avoid splitting this into subcollections unless the document approaches the 1MB Firestore limit.

**Anonymous → real account upgrade** — `useAuth` does not attempt to upgrade the anonymous account via `linkWithCredential` / `linkWithPopup`. Instead, signing up with email or Google creates a brand new Firebase Auth account, which gets a new UID. Any character data created under the anonymous UID is orphaned and not migrated.

**Membership denormalization** — Firestore doesn't support collection group queries on subcollections without indexes. The `memberships` collection is a flat denormalized copy of `parties/{id}/members/{uid}` that enables `getPartiesForUser()` to work without composite indexes.

**Player identity in URL** — Player URLs include their Firebase UID (`/player/:userId`). This makes them stable and bookmarkable. `sessionStorage` and `localStorage` cache role and uid at join time so General/Map views can show correct back-links without re-querying Firestore.

**Multiclassing** — `Character.classes: ClassEntry[]` is the source of truth. The legacy `class`, `subclass`, `level` fields are kept in sync for backward compatibility with components that read them directly. `CharacterHeader` handles migration: if `classes` is empty it reads the legacy fields on display, and writes a proper `ClassEntry` on first edit.

**Number inputs** — Use the shared `NumInput` component (`src/components/shared/NumInput.tsx`) for any number field that commits to Firestore, instead of a raw `<input type="number">` bound directly to the value. It holds local `draft` string state and only commits (via `onCommit`, clamped to optional `min`/`max`) on blur or Enter, preventing the "can't clear before typing" mobile bug where a controlled input bound straight to a numeric prop snaps back before the user can type a replacement digit. Free-typed fields that already hold their own string state (e.g. `HpAdjuster`'s damage/heal amount, `InitiativeTracker`'s new-creature form) don't need it — the bug only affects inputs whose `value` is derived directly from a committed number.

**Toast notifications** — `useToast()` (`src/hooks/useToast.tsx`) exposes `showToast({ message, title?, variant?, position?, duration? })` and `dismissToast(id)`. `ToastProvider` wraps the app in `App.tsx` (inside `AuthProvider`) and owns the toast array + auto-dismiss timers; it renders `ToastViewport` (`src/components/shared/Toast.tsx`), which groups active toasts by `position` and stacks each group with the newest toast closest to its anchor edge. `variant` (`info` | `success` | `warning` | `error`, default `info`) picks the accent color from the existing palette (arcane/jade/ember/crimson). `position` (default `bottom-right`) is one of the 6 corner/edge combos (`top`|`bottom` × `left`|`center`|`right`). `duration` (default `medium`) is `short` (2.5s) / `medium` (4.5s) / `long` (8s) / `persistent` (no auto-dismiss — only the toast's X button calls `dismissToast`). Any component under `ToastProvider` can call `useToast().showToast(...)` without prop drilling.

**Ping vs live pointer** — The map pointer is a "ping" (single click → one Firestore write → canvas animates three expanding rings over 2.2s via `requestAnimationFrame`). It is NOT a live mousemove tracker. Avoid adding any mousemove → Firestore writes; the rate limits and costs are prohibitive.

**Live-synced calculated fields** — Some `Character` fields are formulas over other stats (D&D `initiative` = Dex mod, `passivePerception` = 10 + Wis mod + prof if proficient, `spellSaveDC`/`spellAttackBonus` = prof bonus + spellcasting ability mod; Cosmere `ac`/`cognitiveDefense`/`spiritualDefense` = 10 + the sum of their two linked attributes) but still need to be a single stored number, editable by the player (e.g. for the Alert feat). `useLiveSyncField(computedValue, currentValue, onSync, enabled)` (`src/hooks/useLiveSyncField.ts`) reconciles this: it recomputes and writes the field only when its source stat(s) change **and** the stored value still matches what the formula produced *before* that change — i.e. a manual edit that diverges from the formula is preserved indefinitely across later recalculations, exactly the "live sync until overridden" behavior. All calls for a player's own character live in `PlayerView`'s `PlayerSheet` (not inside the tab components) because that's the one place that's always mounted for the owning player regardless of the active tab, and it's never rendered `readonly` — the DM's read-only sheet modal renders the tab components directly, so it never triggers a write. Every consumer of these fields (player sheet, DM's `PartyOverview`, `GeneralView`) reads the single stored field directly — never recompute the formula ad hoc in a display component, or it'll drift from what the live-synced value actually is (this exact bug existed for D&D Initiative and Passive Perception before this pattern existed: `PartyOverview` was independently adding the Dex/Wis modifier on top of the stored field for display only, so the DM and the player saw different numbers for the same stat).

**Field info buttons** — `InfoButton` (`src/components/shared/InfoButton.tsx`) is a small "?" button meant to sit `absolute top-1 right-1` inside a `relative`-positioned stat box; clicking it calls `useToast().showToast({ title, message, variant: 'info', duration: 'persistent' })` to explain how that field is calculated (or, for manual fields like Cosmere's Deflect or Carry Capacity, where the value is supposed to come from). Persistent duration is intentional — these are opt-in reads, not passing notifications, so only the toast's X button dismisses them.

**Inventory tabs** — Both systems have an Inventory tab (`src/components/player/InventoryTab.tsx` for D&D, `src/components/player/cosmere/InventoryTab.tsx` for Cosmere) built from two shared pieces: `EquipmentNotes` (`src/components/shared/EquipmentNotes.tsx`), a freeform textarea bound to the universal `character.equipment` field for things not worth a full entry, and `InventoryList` (`src/components/shared/InventoryList.tsx`), a structured item CRUD list (`InventoryItem[]`, in `types/index.ts`) shared by `character.inventory` (D&D) and `character.cosmere.inventory` (Cosmere). Each item row is collapsible to show an optional `description`, same interaction pattern as `FeaturesTab`/`TalentsTab`. Each system keeps its own currency panel above the shared pieces (D&D's cp/sp/ep/gp/pp `Character.currency`, Cosmere's `cosmere.marks`) since the denominations don't overlap enough to share.

**Map tokens** — `MapToken` lives on `session.tokens`, using the same 0–1 fractional-coordinate scheme as strokes/pings. Each token is either DM- or player-owned (`ownerType`); a token can optionally link to an `InitiativeEntry` via `initiativeEntryId`, and `MapCanvas` pulses whichever token matches `session.initiative[currentTurn]` while combat is active — this is the only place initiative and the map cross-reference each other. DM-uploaded token art is a separate reusable pool (`tokenImages/{id}` in Firestore, `tokens/dm/{partyId}/` in Storage) so the same image can be dropped onto multiple tokens without re-uploading. Token drag/resize/hide/delete writes go through `updateSession(partyId, { tokens: [...] })` like everything else on the session doc.

**Conditions: levels, custom conditions, and effect rules** — `InitiativeEntry.conditions` is `ActiveCondition[]` (`{conditionId, level?}`), not a flat string array. `conditionId` resolves against a merged library (`mergeConditionLibrary` in `lib/conditions.ts`) of the 15 built-in 5e conditions (only `exhaustion` has levels, 1–6) plus any DM-authored `customConditions` for that party. Conditions only exist on `session.initiative` entries — a character not yet added to combat has none; `PartyOverview`'s inline `ConditionSelector` creates a minimal initiative entry on the fly the first time the DM sets a condition there, so the DM never has to open the Initiative tab first.
  - **Effect rules** (`conditionRules`) let conditions interact — e.g. reaching level 3 on a custom condition can add/remove other conditions or bump their levels. `applyConditionRules` (in `lib/conditions.ts`) is an iterative fixpoint: it re-scans enabled rules top-to-bottom, applying a satisfied rule's actions against the running state, and repeats until a full pass changes nothing or a 10-iteration safety cap is hit (a `console.warn` fires naming any rule still satisfied at the cap). Every write path that changes conditions (`InitiativeTracker`, `PartyOverview`) must pipe the new conditions array through `applyConditionRules(conditions, rules, library)` before saving, or cascades silently won't fire.
  - **`increment_level`/`set_level`/`add` actions are clamped to the target condition's `maxLevel`** (looked up from the merged library, hence `applyConditionRules` needs it as a param). Without this, a rule that forgets to clear its own trigger — e.g. `IF Dread = 5 THEN +1 Exhaustion` with no action removing/lowering Dread — would increment Exhaustion without bound: once clamped, the action becomes a no-op at the cap, so the engine converges instead of re-compounding on every subsequent condition edit (which previously could spam Firestore writes each time the DM touched *any* condition on that combatant). `ConditionManager`'s rule editor also warns inline if none of a rule's actions target any of its own trigger conditions, and restricts action condition dropdowns to leveled conditions when the action type requires one — both catch this class of mistake before it's saved.
  - **Rule order matters** (it affects what a later rule sees within the same pass). `ConditionRule` has no explicit `order` field — the DM's up/down reorder buttons in `ConditionManager` work by swapping the `createdAt` timestamps of two rules, since `subscribeConditionRules` sorts client-side by `createdAt` (deliberately not a Firestore `orderBy`, to avoid requiring a composite index on `partyId` + `createdAt`).
  - **Legacy data migration** — old session docs may still have bare `conditions: string[]`. `subscribeSession` normalizes every entry via `normalizeActiveConditions` on read, and because `InitiativeTracker.updateEntry` spreads the (already-normalized) in-memory entry back into Firestore on *any* patch — not just a conditions edit — old-shaped entries self-heal to the new shape opportunistically as they're touched. This is intentional, not a bug.
  - **Color swatches must stay literal strings.** `ConditionDefinition.color` is one of a fixed set of Tailwind class strings (`CONDITION_COLOR_SWATCHES` in `lib/conditions.ts`), never freeform text or an assembled class name — Tailwind's JIT only generates CSS for class strings it finds literally in source, so a DM-typed color would silently render with no color at all.

## Auth Flow

```
Visit app
  └── Anonymous session created automatically (signInAnonymously)
      └── isAnonymous = true → Landing shows AuthScreen
          ├── signUpEmail() → creates new account (new UID, anon data orphaned)
          ├── signInEmail() → signInWithEmailAndPassword → isAnonymous = false
          └── signInGoogle() → creates new account (new UID, anon data orphaned)
              └── isAnonymous = false → Landing shows Dashboard
                  └── getPartiesForUser() → lists parties with role + character name
                      └── Click party → restores session keys → navigates to player/dm view
```

Sign-out fires `firebaseSignOut`, Firebase creates a new anonymous session, `isAnonymous` flips to `true`, and `PlayerView`/`DMView` redirect to `/` via their `useEffect` guard.

## Styling Conventions

The design system is defined in `tailwind.config.js` and `src/index.css`. Key custom tokens:

**Colors:**
- `obsidian-{600..950}` — background layers (950 = darkest page bg, 800 = cards)
- `ash-{100..600}` — text (100 = primary, 400 = secondary, 600 = muted)
- `ember-{400..600}` — primary accent (orange, used for active states, CTAs)
- `jade-{400..500}` — success / full HP
- `crimson-{400..700}` — danger / low HP / errors
- `arcane-{400..500}` — purple, used for spell slots and expertise

**Fonts:**
- `font-display` → Metamorphous (serif, headers and labels only)
- `font-body` → Crimson Pro (body text, textareas)
- `font-mono` → JetBrains Mono (numbers, codes, dice)

**Component classes** (defined in `@layer components` in index.css):
- `.card` — main card container
- `.card-inner` — nested card / section box
- `.btn-primary` — ember orange CTA button
- `.btn-ghost` — subtle bordered button
- `.btn-danger` — red destructive button
- `.input` — text/number/select input
- `.label` — field label (uppercase, tracked, muted)
- `.stat-box` — centered stat display box
- `.tab` / `.tab-active` — navigation tabs
- `.section-title` — small section header
- `.condition-badge` — colored pill for D&D conditions
- `.prose-dnd` — markdown rendered output styling

## Firestore Security Rules

See `firestore.rules`. Key rules:
- `characters` — owner (userId) can write, anyone authenticated can read (DM needs access)
- `sessions` — anyone authenticated can read/write (DM controls, players observe)
- `notes` — strictly private: only `request.auth.uid == resource.data.ownerId`
- `memberships` — only `request.auth.uid == resource.data.userId`
- `tokenImages` — any authenticated party member can read/create/delete (DM's token-image pool; ownership isn't enforced server-side, same trust model as `sessions`)

**Storage rules** are in a comment block at the bottom of `firestore.rules` — paste them into the Firebase Console under Storage → Rules (separate tab from Firestore Rules).

## Accesibility

Ensure accessibility is taken into account on every new feature, prioritizing high lighthouse scores. These scores should be above 90 to be considered properly accessible.

## Common Patterns

**Any change or addition must also update relevant documentation files: README.md, CLAUDE.md and ARCHITECTURE.md**

**Adding a new character sheet tab:**
1. Create `src/components/player/NewTab.tsx`
2. Add it to the tab array and render in `PlayerView.tsx`
3. Add it to the DM character sheet modal in `DMView.tsx` (readonly prop)

**Adding a new game system:**
1. Add its id to the `GameSystem` union and an entry to the `SYSTEMS` registry (labels + `pill`) in `src/types/index.ts`.
2. Define its data shape (e.g. a `FooData` interface + `blankFooData()`), add it as an optional field on `Character`, and branch `blankCharacter()` on the new id.
3. Build its sheet tabs under `src/components/player/<system>/`, keeping the universal fields (`hp`/`ac`/`initiative`/`speed`/`level`) populated so the DM tools keep working.
4. Branch the tab set + components on `characterSystem()` in both `PlayerView.tsx` and the `DMView` sheet modal; relabel the system-specific stat blocks in `PartyOverview.tsx` / `GeneralView.tsx` via `SYSTEMS[...].labels`.
5. Add the system to the Create Party `<select>` in `Landing.tsx`. See `ARCHITECTURE.md`.

**Adding a new Firestore collection:**
1. Add the interface to `src/types/index.ts`
2. Add CRUD functions to `src/lib/db.ts`
3. Add security rules to `firestore.rules`

**Adding a new real-time field to the shared session:**
1. Add the field to the `Session` interface in `types/index.ts`
2. Update the default in `getOrCreateSession` in `db.ts`
3. Call `updateSession(partyId, { newField: value })` from the appropriate view
4. Read from `session?.newField` in consuming components via `useParty()`
