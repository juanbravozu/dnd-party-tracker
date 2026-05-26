# Firestore Structure — D&D Party Tracker

This document describes the complete Firestore (and Firebase Storage) data model used by the D&D Party Tracker app. If your project shares this Firebase project, read this carefully to avoid collection name collisions and to understand the security rules already in place.

---

## Firebase Services Used

| Service | Export name | Purpose |
|---|---|---|
| Firestore | `db` | All structured app data |
| Firebase Auth | `auth` | User identity (anonymous + Google OAuth + email/password) |
| Firebase Storage | `storage` | Map images and token images |

All credentials are loaded from environment variables (`VITE_FIREBASE_*`).

---

## Firestore Collections Overview

```
firestore/
├── parties/               ← D&D party rooms
│   └── {partyId}/
│       └── members/       ← subcollection: party membership
│           └── {userId}
├── characters/            ← full 5e character sheets
├── sessions/              ← live game state (1 per party)
├── encounters/            ← DM-created encounter templates
├── notes/                 ← private notes (player or DM)
├── memberships/           ← denormalized index for user→parties lookup
└── tokenImages/           ← DM token image pool
```

---

## Collection Details

### 1. `parties/{partyId}`

One document per D&D party. Auto-generated document ID.

| Field | Type | Notes |
|---|---|---|
| `id` | `string` | Mirrors document ID |
| `name` | `string` | Party display name |
| `code` | `string` | 6-character uppercase join code (unique) |
| `dmPasswordHash` | `string` | bcrypt hash of the DM password |
| `createdAt` | `number` | Unix timestamp (ms) |

**Security:** Any authenticated user can read and create. Updates and deletes are **blocked** at the rules level — use the Firebase console or Admin SDK to modify parties.

---

### 2. `parties/{partyId}/members/{userId}`

Subcollection under each party. Document ID is the member's Firebase Auth UID.

| Field | Type | Notes |
|---|---|---|
| `userId` | `string` | Firebase Auth UID; mirrors document ID |
| `role` | `'dm' \| 'player'` | |
| `displayName` | `string` | |
| `joinedAt` | `number` | Unix timestamp (ms) |

**Security:** Any authenticated user can read. Write is restricted to the user whose UID matches the document ID (`request.auth.uid == userId`).

---

### 3. `characters/{charId}`

One document per character sheet. Auto-generated document ID.

| Field | Type | Notes |
|---|---|---|
| `id` | `string` | Mirrors document ID |
| `userId` | `string` | Owner's Firebase Auth UID |
| `partyId` | `string` | The party this character belongs to |
| `name` | `string` | |
| `class` | `string` | Legacy single-class field; prefer `classes[]` |
| `subclass` | `string` | Legacy; prefer `classes[]` |
| `level` | `number` | Total level (sum of `classes[].level`, or legacy value) |
| `classes` | `ClassEntry[]` | Multiclass support — empty means use legacy fields |
| `race` | `string` | |
| `background` | `string` | |
| `alignment` | `string` | |
| `experiencePoints` | `number` | |
| `hp` | `{ current, max, temp: number }` | |
| `ac` | `number` | Armor Class |
| `speed` | `number` | |
| `initiative` | `number` | |
| `proficiencyBonus` | `number` | |
| `passivePerception` | `number` | |
| `inspiration` | `boolean` | |
| `abilityScores` | `Record<AbilityKey, number>` | Keys: `str dex con int wis cha` |
| `savingThrowProficiencies` | `Record<AbilityKey, boolean>` | |
| `skillProficiencies` | `Record<SkillKey, boolean>` | 18 skills |
| `skillExpertise` | `Record<SkillKey, boolean>` | 18 skills |
| `hitDice` | `{ total, remaining: number; die: string }` | e.g. `die: "d8"` |
| `deathSaves` | `{ successes, failures: number }` | |
| `attacks` | `Attack[]` | See sub-type below |
| `spellcastingAbility` | `AbilityKey \| ''` | |
| `spellSaveDC` | `number` | |
| `spellAttackBonus` | `number` | |
| `spellSlots` | `Record<'level1'…'level9', { max, used: number }>` | |
| `spells` | `Spell[]` | See sub-type below |
| `features` | `Feature[]` | See sub-type below |
| `equipment` | `string` | Free-text |
| `currency` | `{ cp, sp, ep, gp, pp: number }` | |
| `notes` | `string` | Free-text character notes |
| `backstory` | `string` | |
| `tokenImageUrl` | `string?` | Firebase Storage URL |
| `tokenColor` | `string?` | Hex color fallback when no image |
| `updatedAt` | `number` | Unix timestamp (ms); auto-set on every write |

#### Sub-types

**`ClassEntry`**
```
{ class: string; subclass: string; level: number; hitDie: string }
```

**`Attack`**
```
{ id: string; name: string; bonus: string; damage: string; damageType: string; notes: string }
```

**`Spell`**
```
{
  id: string; name: string; level: number;   // 0 = cantrip
  school: SpellSchool; castingTime: string; range: string;
  components: string; duration: string; description: string;
  damage: string; saveType: string;
  ritual: boolean; concentration: boolean; prepared: boolean;
}
```

**`Feature`**
```
{ id: string; name: string; source: string; description: string }
```

**Security:** Any authenticated user can read. Create/update/delete restricted to the document's `userId` owner.

---

### 4. `sessions/{partyId}`

One document per party, using the **partyId as document ID** (not auto-generated). This is the real-time live game state hub — it is updated very frequently during play.

| Field | Type | Notes |
|---|---|---|
| `id` | `string` | Same as `partyId` |
| `partyId` | `string` | |
| `active` | `boolean` | |
| `combatMode` | `boolean` | Whether combat tracker is active |
| `currentTurn` | `number` | Index into `initiative[]` |
| `round` | `number` | Combat round counter |
| `initiative` | `InitiativeEntry[]` | See sub-type below |
| `dmMessage` | `string` | Broadcast message from DM |
| `dmMessageVisible` | `boolean` | |
| `maps` | `MapImage[]` | Uploaded map images |
| `activeMapId` | `string` | ID of the currently displayed map |
| `strokes` | `MapStroke[]` | Drawing annotations on the map |
| `ping` | `MapPing \| null` | Temporary map ping; clients auto-clear after ~3s |
| `tokens` | `MapToken[]` | All tokens placed on the map |
| `updatedAt` | `number` | Unix timestamp (ms); auto-set on every write |

#### Sub-types

**`InitiativeEntry`**
```
{
  id: string; type: 'player' | 'creature';
  characterId?: string;   // only for player type
  name: string;
  hp: { current: number; max: number };
  ac: number; initiative: number;
  conditions: Condition[];
  visible: boolean;       // DM toggle; creatures hidden by default
  deathSaves: { successes: number; failures: number };
}
```

**`MapImage`**
```
{ id: string; name: string; url: string; uploadedAt: number }
```

**`MapStroke`**
```
{
  id: string; tool: 'pen' | 'line' | 'rect' | 'circle';
  points: { x: number; y: number }[];  // 0–1 fractions of canvas size
  color: string; width: number;        // 2 | 5 | 10
}
```

**`MapPing`**
```
{ x: number; y: number; id: string; sentAt: number }
// x/y are 0–1 fractions of canvas dimensions
```

**`MapToken`**
```
{
  id: string; ownerId: string; ownerType: 'player' | 'dm';
  label: string; imageUrl: string | null; defaultColor: string;
  x: number; y: number;   // 0–1 fractions of canvas dimensions
  size: number;            // radius as fraction of min(canvasW, canvasH); default 0.04
  hidden: boolean;         // DM sees dimmed; players cannot see
  initiativeEntryId: string | null;
  mapId: string;
}
```

**Conditions enum**
```
'blinded' | 'charmed' | 'deafened' | 'exhaustion' | 'frightened' | 'grappled'
| 'incapacitated' | 'invisible' | 'paralyzed' | 'petrified' | 'poisoned'
| 'prone' | 'restrained' | 'stunned' | 'unconscious'
```

**Security:** Any authenticated user can read and write. DM-only writes are enforced by the application, not by Firestore rules.

---

### 5. `encounters/{encId}`

Pre-built encounter templates created by the DM. Auto-generated document ID.

| Field | Type | Notes |
|---|---|---|
| `id` | `string` | Mirrors document ID |
| `partyId` | `string` | |
| `name` | `string` | |
| `description` | `string` | |
| `creatures` | `EncounterCreature[]` | See sub-type below |
| `createdAt` | `number` | Unix timestamp (ms) |

**`EncounterCreature`**
```
{ id: string; name: string; maxHp: number; ac: number; initiativeBonus: number; type: string; quantity: number }
```

**Security:** Any authenticated user can read and write.

---

### 6. `notes/{noteId}`

Private notes. Auto-generated document ID.

| Field | Type | Notes |
|---|---|---|
| `id` | `string` | Mirrors document ID |
| `ownerId` | `string` | `characterId` for players; Firebase Auth UID for DM |
| `ownerType` | `'character' \| 'dm'` | |
| `partyId` | `string` | |
| `title` | `string` | |
| `content` | `string` | Raw markdown |
| `createdAt` | `number` | Unix timestamp (ms) |
| `updatedAt` | `number` | Unix timestamp (ms); auto-set on every write |

**Security:** Strictly private. Read and write only allowed when `request.auth.uid == resource.data.ownerId`. No other user can see any note.

---

### 7. `memberships/{userId_partyId}`

Denormalized flat collection used to query "all parties a user belongs to" without needing a collection-group index on the `members` subcollection. Document ID is a composite key: `{userId}_{partyId}`.

| Field | Type | Notes |
|---|---|---|
| `userId` | `string` | Firebase Auth UID |
| `partyId` | `string` | |
| `role` | `'dm' \| 'player'` | |
| `displayName` | `string` | |
| `joinedAt` | `number` | Unix timestamp (ms) |

**Security:** Each user can only read and write their own records (`request.auth.uid == resource.data.userId`).

> **Note:** When a user joins a party, two writes happen in sequence (not a batch): one to `parties/{partyId}/members/{userId}` and one to `memberships/{userId}_{partyId}`. These can theoretically diverge if one fails.

---

### 8. `tokenImages/{imageId}`

DM token image pool for a party. Images are stored in Firebase Storage; only the download URL lives here. Auto-generated document ID.

| Field | Type | Notes |
|---|---|---|
| `id` | `string` | Mirrors document ID |
| `partyId` | `string` | |
| `name` | `string` | Display name |
| `url` | `string` | Firebase Storage download URL |
| `uploadedAt` | `number` | Unix timestamp (ms) |

**Security:** Any authenticated user can read, create, and delete.

---

## Firebase Storage Structure

Storage paths follow this layout (rules are commented out in `firestore.rules` and must be applied separately in the Storage → Rules tab):

```
storage/
├── maps/{partyId}/{imageId}            ← map background images
├── tokens/players/{userId}/{imageId}   ← player character token images
└── tokens/dm/{partyId}/{imageId}       ← DM token pool images
```

Storage rules (when applied):
- **Maps**: any authenticated user can read/write
- **Player tokens**: any authenticated user can read; write restricted to the matching `userId`
- **DM tokens**: any authenticated user can read/write

---

## Timestamps Convention

All timestamps are **Unix epoch milliseconds** (`Date.now()`), stored as Firestore `number` fields — not Firestore `Timestamp` objects.

---

## Indexes Required

The following composite indexes are needed (Firestore will prompt to create them on first query failure):

| Collection | Fields | Usage |
|---|---|---|
| `characters` | `partyId ASC` | `subscribeCharacters` |
| `characters` | `partyId ASC, userId ASC` | `subscribeMyCharacter`, `getPartiesForUser` |
| `encounters` | `partyId ASC` | `subscribeEncounters` |
| `memberships` | `userId ASC` | `getPartiesForUser` |
| `notes` | `ownerId ASC` | `subscribeNotes` |
| `tokenImages` | `partyId ASC` | `subscribeDmTokenImages` |

---

## Potential Conflicts If Sharing This Firebase Project

If your project uses this same Firebase project, watch out for:

1. **Collection name collisions** — avoid using any of: `parties`, `characters`, `sessions`, `encounters`, `notes`, `memberships`, `tokenImages`.
2. **Security rules** — the existing rules are permissive for `sessions`, `encounters`, and `tokenImages` (any authenticated user can write). If your app adds authenticated users, they will be able to write to those collections too.
3. **Auth users are shared** — Firebase Auth is project-scoped. Any user created in your app will also exist in this app's auth, and vice versa.
4. **Storage buckets are shared** — use a clearly distinct top-level path prefix to avoid collisions with `maps/` and `tokens/`.
