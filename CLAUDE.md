# Tavern — D&D 5e Companion

A real-time D&D 5e companion web app for groups. Players manage character sheets on their phones, the DM runs encounters and shares maps, and a shared General View displays live HP and initiative on a table screen.

## Tech Stack

- **Vite + React 18 + TypeScript** — no Next.js, purely client-side SPA
- **Firebase** — Firestore (real-time DB), Auth (email, Google, anonymous), Storage (map images)
- **Tailwind CSS v3** — custom design system, dark obsidian theme
- **React Router v6** — client-side routing
- **bcryptjs** — DM password hashing (client-side, intentional for this use case)

## Running the Project

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # outputs to dist/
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
│   └── useParty.tsx                 # Party context — real-time session, characters, members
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
    │   ├── MapCanvas.tsx            # HTML5 canvas — renders image, strokes, ping animation
    │   └── DmToolbar.tsx            # Tool picker, palette, map switcher, upload
    ├── notes/
    │   ├── MarkdownEditor.tsx       # Textarea + formatting toolbar + edit/preview toggle
    │   ├── MarkdownRenderer.tsx     # Zero-dependency markdown → HTML parser
    │   └── NotesList.tsx            # Entry list with sort, delete confirmation, inline editor
    ├── player/
    │   ├── AttacksTab.tsx           # Attack list with stable form state
    │   ├── CharacterHeader.tsx      # Name, class (multiclass), race, alignment, XP
    │   ├── CombatTab.tsx            # AC, speed, initiative, hit dice
    │   ├── CoreStatsTab.tsx         # Ability scores, saving throws, skills
    │   ├── DeathSaves.tsx           # Death save tracker (shown only at 0 HP)
    │   ├── FeaturesTab.tsx          # Features/traits, equipment, currency
    │   ├── HpAdjuster.tsx           # HP bar + damage/heal/temp HP adjuster
    │   ├── NotesTab.tsx             # Private notes (NotesList) + backstory field
    │   └── SpellsTab.tsx            # Spell slots + full spell list with school/level filtering
    └── shared/
        ├── AccountMenu.tsx          # Avatar dropdown — account info, My Parties, sign out
        └── HpBar.tsx                # Reusable HP bar component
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
  ├── name, code (6-char uppercase), dmPasswordHash, createdAt
  └── members/{userId}
        └── role ('dm'|'player'), displayName, joinedAt

characters/{characterId}            ← top-level, NOT subcollection
  └── (full Character shape — see types/index.ts)

sessions/{partyId}                  ← one per party, keyed by partyId
  ├── active, combatMode, currentTurn, round
  ├── initiative: InitiativeEntry[]
  ├── dmMessage, dmMessageVisible
  ├── maps: MapImage[], activeMapId
  ├── strokes: MapStroke[]
  └── ping: MapPing | null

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
```

## Firebase Storage

```
maps/{partyId}/{imageId}.{ext}
```

CORS must be configured on the bucket for localhost and production domains via `gsutil cors set cors.json gs://your-bucket`. See README for the cors.json format.

## Key Design Decisions

**Coordinate system for map drawings** — All stroke points are stored as 0–1 fractions of canvas dimensions, not pixels. This means drawings render identically on any screen size. Multiply by `canvas.width` / `canvas.height` when drawing.

**Session document as shared state** — Everything the DM controls in real time (initiative, combat mode, DM messages, map strokes, ping) lives on the single `sessions/{partyId}` document. All views subscribe to this via `useParty()`. Avoid splitting this into subcollections unless the document approaches the 1MB Firestore limit.

**Anonymous → real account upgrade** — `useAuth` does not attempt to upgrade the anonymous account via `linkWithCredential` / `linkWithPopup`. Instead, signing up with email or Google creates a brand new Firebase Auth account, which gets a new UID. Any character data created under the anonymous UID is orphaned and not migrated.

**Membership denormalization** — Firestore doesn't support collection group queries on subcollections without indexes. The `memberships` collection is a flat denormalized copy of `parties/{id}/members/{uid}` that enables `getPartiesForUser()` to work without composite indexes.

**Player identity in URL** — Player URLs include their Firebase UID (`/player/:userId`). This makes them stable and bookmarkable. `sessionStorage` and `localStorage` cache role and uid at join time so General/Map views can show correct back-links without re-querying Firestore.

**Multiclassing** — `Character.classes: ClassEntry[]` is the source of truth. The legacy `class`, `subclass`, `level` fields are kept in sync for backward compatibility with components that read them directly. `CharacterHeader` handles migration: if `classes` is empty it reads the legacy fields on display, and writes a proper `ClassEntry` on first edit.

**Number inputs** — Use the `NumInput` component in `CoreStatsTab` as a pattern for any number field that should allow an empty intermediate state while typing. It holds local `draft` string state and only commits to Firestore on blur or Enter, preventing the "can't clear before typing" mobile bug.

**Ping vs live pointer** — The map pointer is a "ping" (single click → one Firestore write → canvas animates three expanding rings over 2.2s via `requestAnimationFrame`). It is NOT a live mousemove tracker. Avoid adding any mousemove → Firestore writes; the rate limits and costs are prohibitive.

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
- `font-display` → Cinzel (serif, headers and labels only)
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

**Storage rules** are in a comment block at the bottom of `firestore.rules` — paste them into the Firebase Console under Storage → Rules (separate tab from Firestore Rules).

## Planned / Future Features

Features discussed but not yet implemented:

- **Fog of war** — DM paints hidden regions on the map canvas; players cannot see underneath
- **Tokens** — Draggable character/creature markers on the map; players move only their own; token highlight syncs with initiative tracker active turn
- **Token assignment to initiative** — When combat mode is on, the active combatant's token is highlighted on the map

## Common Patterns

**Adding a new character sheet tab:**
1. Create `src/components/player/NewTab.tsx`
2. Add it to the tab array and render in `PlayerView.tsx`
3. Add it to the DM character sheet modal in `DMView.tsx` (readonly prop)

**Adding a new Firestore collection:**
1. Add the interface to `src/types/index.ts`
2. Add CRUD functions to `src/lib/db.ts`
3. Add security rules to `firestore.rules`

**Adding a new real-time field to the shared session:**
1. Add the field to the `Session` interface in `types/index.ts`
2. Update the default in `getOrCreateSession` in `db.ts`
3. Call `updateSession(partyId, { newField: value })` from the appropriate view
4. Read from `session?.newField` in consuming components via `useParty()`