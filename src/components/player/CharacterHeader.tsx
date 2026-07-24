import { useState, useRef } from 'react'
import type { Character, ClassEntry } from '../../types'
import { TOKEN_DEFAULT_COLORS } from '../../types'
import { updateCharacter } from '../../lib/db'
import { ref as storageRef, uploadBytesResumable, getDownloadURL } from 'firebase/storage'
import { storage } from '../../lib/firebase'
import NumInput from '../shared/NumInput'

interface Props { character: Character; readonly?: boolean }

const CLASSES = [
  'Artificer','Barbarian','Bard','Cleric','Druid','Fighter',
  'Monk','Paladin','Ranger','Rogue','Sorcerer','Warlock','Wizard',
]

const RACES = [
  'Dragonborn','Dwarf','Elf','Gnome','Half-Elf','Half-Orc',
  'Halfling','Human','Tiefling','Aasimar','Tabaxi','Tortle','Other',
]

const ALIGNMENTS = [
  'Lawful Good','Neutral Good','Chaotic Good',
  'Lawful Neutral','True Neutral','Chaotic Neutral',
  'Lawful Evil','Neutral Evil','Chaotic Evil',
]

const HIT_DICE: Record<string, string> = {
  Artificer: 'd8', Barbarian: 'd12', Bard: 'd8', Cleric: 'd8', Druid: 'd8',
  Fighter: 'd10', Monk: 'd8', Paladin: 'd10', Ranger: 'd10', Rogue: 'd8',
  Sorcerer: 'd6', Warlock: 'd8', Wizard: 'd6',
}

function genId() { return Math.random().toString(36).slice(2, 9) }

function getDefaultTokenColor(userId: string): string {
  const hash = userId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
  return TOKEN_DEFAULT_COLORS[hash % TOKEN_DEFAULT_COLORS.length]
}

export default function CharacterHeader({ character, readonly = false }: Props) {
  const [uploadingToken, setUploadingToken] = useState(false)
  const tokenFileRef = useRef<HTMLInputElement>(null)

  async function handleTokenUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingToken(true)
    try {
      const id = genId()
      const ext = file.name.split('.').pop() ?? 'jpg'
      const sRef = storageRef(storage, `tokens/players/${character.userId}/${id}.${ext}`)
      const task = uploadBytesResumable(sRef, file)
      await new Promise<void>((resolve, reject) => {
        task.on('state_changed', null, reject, async () => {
          const url = await getDownloadURL(task.snapshot.ref)
          await updateCharacter(character.id, { tokenImageUrl: url })
          resolve()
        })
      })
    } finally {
      setUploadingToken(false)
      e.target.value = ''
    }
  }

  // Use classes array if it has entries, otherwise migrate legacy fields on first edit
  const classes: ClassEntry[] = character.classes?.length
    ? character.classes
    : character.class
      ? [{ class: character.class, subclass: character.subclass || '', level: character.level || 1, hitDie: HIT_DICE[character.class] || 'd8' }]
      : []

  const totalLevel = classes.reduce((s, c) => s + (c.level || 0), 0)

  async function updateField(field: keyof Character, value: string | number) {
    await updateCharacter(character.id, { [field]: value } as Partial<Character>)
  }

  async function updateClasses(updated: ClassEntry[]) {
    const totalLvl = updated.reduce((s, c) => s + (c.level || 0), 0)
    // Keep legacy fields in sync for backward compat with other components
    const primary = updated[0]
    await updateCharacter(character.id, {
      classes: updated,
      class: primary?.class ?? '',
      subclass: primary?.subclass ?? '',
      level: totalLvl || 1,
    })
  }

  function addClass() {
    updateClasses([...classes, { id: genId(), class: '', subclass: '', level: 1, hitDie: 'd8' } as ClassEntry])
  }

  function removeClass(idx: number) {
    updateClasses(classes.filter((_, i) => i !== idx))
  }

  function updateClass(idx: number, patch: Partial<ClassEntry>) {
    const updated = classes.map((c, i) => {
      if (i !== idx) return c
      const merged = { ...c, ...patch }
      // Auto-fill hit die when class is selected
      if (patch.class && HIT_DICE[patch.class]) merged.hitDie = HIT_DICE[patch.class]
      return merged
    })
    updateClasses(updated)
  }

  // For class initialization — if no classes yet, start with one
  function ensureClasses() {
    if (classes.length === 0) {
      updateClasses([{ class: '', subclass: '', level: 1, hitDie: 'd8' }])
    }
  }

  const tokenColor = character.tokenColor ?? getDefaultTokenColor(character.userId)
  const initial = (character.name?.[0] ?? '?').toUpperCase()

  return (
    <div className="card-inner p-4 space-y-4">
      {/* Token avatar — editable for player, read-only display for DM */}
      <div className="flex items-center gap-4">
        <div className="relative flex-shrink-0">
          <div
            className={`w-14 h-14 rounded-full overflow-hidden border-2 border-obsidian-600 flex items-center justify-center text-xl font-display font-bold ${
              !readonly ? 'group cursor-pointer hover:border-ember-500 transition-colors' : ''
            }`}
            style={{ background: character.tokenImageUrl ? undefined : tokenColor }}
            onClick={!readonly ? () => tokenFileRef.current?.click() : undefined}
          >
            {character.tokenImageUrl ? (
              <img src={character.tokenImageUrl} alt="Token" className="w-full h-full object-cover" />
            ) : (
              <span className="text-white/90">{initial}</span>
            )}
            {uploadingToken && (
              <div className="absolute inset-0 bg-black/50 rounded-full flex items-center justify-center">
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              </div>
            )}
          </div>
          {!readonly && (
            <div className="absolute -bottom-0.5 -right-0.5 w-5 h-5 bg-obsidian-800 border border-obsidian-600 rounded-full flex items-center justify-center pointer-events-none">
              <span className="text-ash-400 text-xs leading-none">✎</span>
            </div>
          )}
        </div>
        <div className="min-w-0">
          <p className="label mb-0.5">Map Token</p>
          <p className="text-ash-400 text-xs leading-snug">
            {readonly
              ? (character.tokenImageUrl ? 'Custom token image set' : 'Using default token')
              : (character.tokenImageUrl ? 'Click to change image' : 'Click to upload a token image')}
          </p>
        </div>
        {!readonly && (
          <input ref={tokenFileRef} type="file" accept="image/*" className="hidden" onChange={handleTokenUpload} />
        )}
      </div>

      {/* Name */}
      <div>
        {readonly ? (
          <h2 className="font-display text-2xl text-ash-100">{character.name || 'Unnamed Hero'}</h2>
        ) : (
          <input
            className="bg-transparent border-b-2 border-obsidian-600 focus:border-ember-500 outline-none
                       font-display text-2xl text-ash-100 w-full pb-1 placeholder-ash-600"
            value={character.name}
            placeholder="Character Name"
            onChange={e => updateField('name', e.target.value)}
          />
        )}
      </div>

      {/* Classes */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <p className="label mb-0">Class{classes.length > 1 ? 'es' : ''}</p>
          {!readonly && (
            <button
              className="text-xs text-ash-400 hover:text-ash-300 transition-colors font-display tracking-wide"
              onClick={() => { ensureClasses(); addClass() }}
            >
              + Add Class
            </button>
          )}
        </div>

        {readonly ? (
          <div className="flex flex-wrap gap-2">
            {classes.length > 0 ? classes.map((c, i) => (
              <span key={i} className="text-ash-200 text-sm">
                {c.class}{c.subclass ? ` (${c.subclass})` : ''} {c.level}
                {i < classes.length - 1 && <span className="text-ash-400"> /</span>}
              </span>
            )) : <span className="text-ash-400 text-sm">—</span>}
          </div>
        ) : (
          <div className="space-y-2">
            {(classes.length === 0 ? [{ class: '', subclass: '', level: 1, hitDie: 'd8' }] : classes).map((entry, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-end">
                {/* Class */}
                <div className="col-span-4">
                  {idx === 0 && <label className="label" htmlFor="char-class-0">Class</label>}
                  <select
                    id={idx === 0 ? 'char-class-0' : undefined}
                    className="input"
                    value={entry.class}
                    onChange={e => {
                      const value = e.target.value
                      if (classes.length === 0) {
                        // First class selection — create the entry atomically in one write
                        const newEntry: ClassEntry = {
                          class: value,
                          subclass: '',
                          level: 1,
                          hitDie: HIT_DICE[value] || 'd8',
                        }
                        updateClasses([newEntry])
                      } else {
                        updateClass(idx, { class: value })
                      }
                    }}
                  >
                    <option value="">Select…</option>
                    {CLASSES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                {/* Subclass */}
                <div className="col-span-4">
                  {idx === 0 && <label className="label" htmlFor="char-subclass-0">Subclass</label>}
                  <input
                    id={idx === 0 ? 'char-subclass-0' : undefined}
                    className="input"
                    value={entry.subclass}
                    placeholder="e.g. Evocation"
                    onChange={e => updateClass(idx, { subclass: e.target.value })}
                  />
                </div>
                {/* Level */}
                <div className="col-span-2">
                  {idx === 0 && <label className="label" htmlFor="char-level-0">Lvl</label>}
                  <NumInput
                    id={idx === 0 ? 'char-level-0' : undefined}
                    className="input text-center font-mono"
                    min={1} max={20}
                    value={entry.level}
                    onCommit={n => updateClass(idx, { level: n })}
                  />
                </div>
                {/* Remove button */}
                <div className="col-span-2 flex items-center justify-center pb-0.5">
                  {classes.length > 1 ? (
                    <button
                      className="inline-flex items-center justify-center h-9 w-9 text-ash-400 hover:text-crimson-400 text-sm transition-colors"
                      onClick={() => removeClass(idx)}
                      aria-label="Remove class"
                    >✕</button>
                  ) : <span />}
                </div>
              </div>
            ))}
            {classes.length > 1 && (
              <p className="text-ash-400 text-xs font-display">Total level: {totalLevel}</p>
            )}
          </div>
        )}
      </div>

      {/* Race, Background, Alignment, XP */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {/* Race */}
        <div>
          <label className="label" htmlFor="char-race">Race</label>
          {readonly ? (
            <p className="text-ash-200 text-sm">{character.race || '—'}</p>
          ) : (
            <select id="char-race" className="input" value={character.race} onChange={e => updateField('race', e.target.value)}>
              <option value="">Select…</option>
              {RACES.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          )}
        </div>

        {/* Background */}
        <div>
          <label className="label" htmlFor="char-background">Background</label>
          {readonly ? (
            <p className="text-ash-200 text-sm">{character.background || '—'}</p>
          ) : (
            <input
              id="char-background"
              className="input"
              value={character.background}
              placeholder="Acolyte"
              onChange={e => updateField('background', e.target.value)}
            />
          )}
        </div>

        {/* Alignment — fixed set of values */}
        <div>
          <label className="label" htmlFor="char-alignment">Alignment</label>
          {readonly ? (
            <p className="text-ash-200 text-sm">{character.alignment || '—'}</p>
          ) : (
            <select id="char-alignment" className="input" value={character.alignment} onChange={e => updateField('alignment', e.target.value)}>
              <option value="">Select…</option>
              {ALIGNMENTS.map(a => <option key={a} value={a}>{a}</option>)}
            </select>
          )}
        </div>

        {/* XP */}
        <div>
          <label className="label" htmlFor="char-xp">Experience Points</label>
          {readonly ? (
            <p className="text-ash-200 text-sm">{character.experiencePoints ?? 0}</p>
          ) : (
            <NumInput
              id="char-xp"
              className="input font-mono"
              min={0}
              value={character.experiencePoints ?? 0}
              onCommit={n => updateField('experiencePoints', n)}
            />
          )}
        </div>
      </div>

      {/* Inspiration */}
      {!readonly && (
        <div>
          <label className="label" htmlFor="char-inspiration">Inspiration</label>
          <button
            id="char-inspiration"
            onClick={() => updateCharacter(character.id, { inspiration: !character.inspiration })}
            className={`px-3 py-1.5 rounded text-sm font-display tracking-wide transition-all ${
              character.inspiration
                ? 'bg-yellow-500/20 border border-yellow-500/50 text-yellow-400'
                : 'border border-obsidian-600 text-ash-400 hover:border-ash-500'
            }`}
          >
            {character.inspiration ? '✦ Inspired' : 'No Inspiration'}
          </button>
        </div>
      )}
      {readonly && character.inspiration && (
        <p className="text-yellow-400 text-sm">✦ Inspired</p>
      )}
    </div>
  )
}
