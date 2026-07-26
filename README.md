# Tavern — TTRPG Companion

A real-time tabletop RPG companion app for your group. Built with Vite + React + TypeScript + Firebase.

Tavern is **multi-system**: each party is created under a game system, and the character sheets adapt to it. Two systems ship today — **D&D 5e** and the **Cosmere RPG** (Stormlight Archive) — while the DM's shared tools (initiative, HP tracking, maps, conditions, encounters) work identically across both. See [ARCHITECTURE.md](ARCHITECTURE.md) for how systems are modeled.

---

## Setup Guide

### 1. Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com) and create a new project
2. Enable **Authentication**:
   - Go to Authentication → Sign-in method
   - Enable **Anonymous** sign-in
3. Enable **Firestore Database**:
   - Go to Firestore Database → Create database
   - Start in **test mode** for now (you'll apply security rules later)
4. Register a **Web App**:
   - Go to Project Settings → Your apps → Add app → Web
   - Copy the SDK config values

### 2. Configure Environment

```bash
cp .env.example .env.local
```

Fill in your Firebase values in `.env.local`.

### 3. Apply Firestore Security Rules

In the Firebase Console → Firestore Database → Rules, paste the contents of `firestore.rules`.

### 4. Install & Run

```bash
npm install
npm run dev
```

### 5. Build for Production

```bash
npm run build
```

Deploy the `dist/` folder to Firebase Hosting, Vercel, Netlify, or any static host.

---

## How It Works

### Roles

| Role | URL | Description |
|------|-----|-------------|
| Anyone | `/` | Create or join a party |
| Player/DM | `/party/:code/join` | Choose role (DM requires password) |
| Player | `/party/:code/player` | Full character sheet |
| DM | `/party/:code/dm` | Dashboard with initiative tracker |
| General (all) | `/party/:code/general` | Shared TV/table display |

### Flow

1. **DM creates a party** at `/` with a name, **game system**, and password → gets a 6-character code (e.g. `XK9Q2A`). The system is fixed for the life of the party.
2. **Players join** by entering the code at `/` → directed to `/party/XK9Q2A/join` → choose "Player". The join screen shows a colored pill with the party's system.
3. **DM accesses dashboard** by joining with their code and choosing "Dungeon Master" + password
4. **General View** is opened on a shared screen (TV, tablet, etc.) at `/party/XK9Q2A/general` — no login needed, just read-only display

### Character Sheet Tabs

The sheet renders the tab set for the party's system.

**D&D 5e**
- **Stats** — Ability scores, saving throws, skills with proficiency/expertise
- **Combat** — AC, speed, initiative (auto-fills from Dex modifier), passive perception (auto-fills from Wis modifier + proficiency), hit dice — auto-calculated fields have a "?" info button and stay editable to override
- **Attacks** — Weapon/attack list
- **Spells** — Spell slots per level with used/remaining tracking; Save DC / Attack Bonus auto-fill from proficiency bonus + spellcasting ability modifier
- **Features** — Class features, racial traits, feats
- **Inventory** — Currency (cp/sp/ep/gp/pp), quick notes for small things not worth a full entry, and a structured item list (name, category, amount, value, weight, optional collapsible description)
- **Notes** — Private notes + backstory

**Cosmere RPG**
- **Stats** — Expertises, the six attributes (Physical/Cognitive/Spiritual pairs), attribute-linked skills, and custom skills (e.g. Radiant surges — freeform name + attribute + rank)
- **Combat** — Physical/Cognitive/Spiritual Defense (auto-fill from their linked attributes, "?" info button, stays editable to override), Deflect (manual — comes from equipped armor/shield), Movement, Senses, Carry Capacity (manual Lift/Carry weights with an info button showing the Strength-based table), Recovery die, Focus & Investiture pools. No Initiative stat.
- **Attacks** — Attack list (name, bonus, dice, damage type, notes)
- **Talents** — Path/ancestry talents
- **Goals** — Individual goals, each with a 3-step progress tracker
- **Inventory** — Marks (money), quick notes for small things not worth a full entry, and a structured item list (name, category, amount, value, weight, optional collapsible description)
- **Notes** — Private notes + backstory

> **Universal fields.** Regardless of system, every character keeps numeric `hp`, `ac`, `initiative`, `speed`, and `level` — these are what the DM's combat tools read. In Cosmere they're relabeled (Health, Physical Defense, Movement, Level) but stored on the same fields, so initiative and HP tracking work without any system-specific branching. (Cosmere's Combat tab doesn't surface `initiative` in its UI, since the system has no Initiative stat, but the field still exists on the shared schema.)

### DM Dashboard

- **Party panel** — Live HP bars and at-a-glance stats for all characters, with labels that follow the party's system (e.g. AC / passive perception / spell slots for D&D; the three Defenses + Deflect for Cosmere)
- **Initiative tracker** — Add players (one click), add creatures manually, load pre-built encounters; next/prev turn buttons, condition tags per combatant, visibility toggle for creatures (hidden from General View until revealed)
- **Encounters** — Build fights ahead of time with creature stats, load them all at once into the tracker

### Maps & Tokens

- **Maps** — DM uploads one or more map images per party and switches the active one; players see whatever the DM has active
- **Drawing** — Pen, line, rectangle, and circle tools in a color palette, plus an eraser; strokes sync live to everyone viewing the map
- **Ping** — Click to drop an animated ping that all viewers see, without a live-tracking cursor
- **Tokens** — DM places colored or custom-image tokens on the map (image tokens come from a reusable per-party upload pool); tokens can be resized, hidden from players, and linked to an initiative entry — a linked token pulses on the map while it's that combatant's turn
- **Initiative sidebar** — A collapsible panel on the map view mirrors the initiative tracker (turn order, HP, next/prev turn) so the DM doesn't need to switch tabs mid-combat

### Real-Time Sync

All state changes (HP updates, initiative changes, DM messages) propagate instantly to all connected views via Firestore listeners.

---

## Project Structure

```
src/
├── components/
│   ├── dm/                     # DM-only panels (initiative, conditions, encounters, party overview)
│   ├── player/                 # D&D 5e character-sheet tabs
│   │   └── cosmere/            # Cosmere RPG character-sheet tabs (Header, Stats, Combat, Attacks, Talents, Goals, Inventory)
│   ├── map/                    # Shared map canvas, DM toolbar, maps/tokens panels, initiative sidebar
│   ├── notes/                  # Markdown editor/renderer + notes list
│   └── shared/                 # HpBar, AccountMenu, NumInput, Toast, InfoButton, EquipmentNotes, InventoryList
├── hooks/
│   ├── useAuth.tsx
│   ├── useParty.tsx
│   ├── useToast.tsx            # Global toast/notification context
│   └── useLiveSyncField.ts     # Auto-calculated fields that stay overridable
├── lib/
│   ├── db.ts                   # All Firestore reads/writes
│   ├── firebase.ts
│   └── conditions.ts           # Condition library + effect-rule engine
├── types/
│   └── index.ts                # All types, the SYSTEMS registry, and system helpers
├── views/
│   ├── DMView.tsx
│   ├── GeneralView.tsx
│   ├── JoinView.tsx
│   ├── Landing.tsx
│   ├── MapView.tsx
│   └── PlayerView.tsx
├── App.tsx
├── index.css
└── main.tsx
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for the full data model, the multi-system design, and the real-time sync approach.
