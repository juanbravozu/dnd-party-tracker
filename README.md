# Tavern — D&D 5e Companion

A real-time D&D 5e companion app for your group. Built with Vite + React + TypeScript + Firebase.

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

1. **DM creates a party** at `/` with a name and password → gets a 6-character code (e.g. `XK9Q2A`)
2. **Players join** by entering the code at `/` → directed to `/party/XK9Q2A/join` → choose "Player"
3. **DM accesses dashboard** by joining with their code and choosing "Dungeon Master" + password
4. **General View** is opened on a shared screen (TV, tablet, etc.) at `/party/XK9Q2A/general` — no login needed, just read-only display

### Character Sheet Tabs

- **Stats** — Ability scores, saving throws, skills with proficiency/expertise
- **Combat** — AC, speed, initiative, hit dice, attacks
- **Spells** — Spell slots per level with used/remaining tracking
- **Features** — Class features, racial traits, feats
- **Notes** — Session notes + backstory

### DM Dashboard

- **Party panel** — Live HP bars, AC, passive perception, spell slots at a glance for all characters
- **Initiative tracker** — Add players (one click), add creatures manually, load pre-built encounters; next/prev turn buttons, condition tags per combatant, visibility toggle for creatures (hidden from General View until revealed)
- **Encounters** — Build fights ahead of time with creature stats, load them all at once into the tracker

### Real-Time Sync

All state changes (HP updates, initiative changes, DM messages) propagate instantly to all connected views via Firestore listeners.

---

## Project Structure

```
src/
├── components/
│   ├── dm/
│   │   ├── ConditionSelector.tsx
│   │   ├── EncounterManager.tsx
│   │   ├── InitiativeTracker.tsx
│   │   └── PartyOverview.tsx
│   ├── player/
│   │   ├── CharacterHeader.tsx
│   │   ├── CombatTab.tsx
│   │   ├── CoreStatsTab.tsx
│   │   ├── DeathSaves.tsx
│   │   ├── FeaturesTab.tsx
│   │   ├── HpAdjuster.tsx
│   │   ├── NotesTab.tsx
│   │   └── SpellsTab.tsx
│   └── shared/
│       └── HpBar.tsx
├── hooks/
│   ├── useAuth.tsx
│   └── useParty.tsx
├── lib/
│   ├── db.ts
│   └── firebase.ts
├── types/
│   └── index.ts
├── views/
│   ├── DMView.tsx
│   ├── GeneralView.tsx
│   ├── JoinView.tsx
│   ├── Landing.tsx
│   └── PlayerView.tsx
├── App.tsx
├── index.css
└── main.tsx
```
