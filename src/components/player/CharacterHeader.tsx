import { useState } from 'react'
import type { Character, ClassEntry } from '../../types'
import { updateCharacter } from '../../lib/db'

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

export default function CharacterHeader({ character, readonly = false }: Props) {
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
    updateClasses([...classes, { id: genId(), class: '', subclass: '', level: 1, hitDie: 'd8' } as any])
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

  return (
    <div className="card-inner p-4 space-y-4">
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
          <label className="label mb-0">Class{classes.length > 1 ? 'es' : ''}</label>
          {!readonly && (
            <button
              className="text-xs text-ash-500 hover:text-ash-300 transition-colors font-display tracking-wide"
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
                {i < classes.length - 1 && <span className="text-ash-600"> /</span>}
              </span>
            )) : <span className="text-ash-500 text-sm">—</span>}
          </div>
        ) : (
          <div className="space-y-2">
            {(classes.length === 0 ? [{ class: '', subclass: '', level: 1, hitDie: 'd8' }] : classes).map((entry, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-end">
                {/* Class */}
                <div className="col-span-4">
                  {idx === 0 && <label className="label">Class</label>}
                  <select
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
                  {idx === 0 && <label className="label">Subclass</label>}
                  <input
                    className="input"
                    value={entry.subclass}
                    placeholder="e.g. Evocation"
                    onChange={e => updateClass(idx, { subclass: e.target.value })}
                  />
                </div>
                {/* Level */}
                <div className="col-span-2">
                  {idx === 0 && <label className="label">Lvl</label>}
                  <input
                    className="input text-center font-mono"
                    type="number" min={1} max={20}
                    value={entry.level}
                    onChange={e => updateClass(idx, { level: Math.max(1, Math.min(20, parseInt(e.target.value) || 1)) })}
                  />
                </div>
                {/* Remove button */}
                <div className="col-span-2 flex items-center justify-center pb-0.5">
                  {classes.length > 1 ? (
                    <button
                      className="text-ash-600 hover:text-crimson-400 text-sm transition-colors"
                      onClick={() => removeClass(idx)}
                    >✕</button>
                  ) : <span />}
                </div>
              </div>
            ))}
            {classes.length > 1 && (
              <p className="text-ash-600 text-xs font-display">Total level: {totalLevel}</p>
            )}
          </div>
        )}
      </div>

      {/* Race, Background, Alignment, XP */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {/* Race */}
        <div>
          <label className="label">Race</label>
          {readonly ? (
            <p className="text-ash-200 text-sm">{character.race || '—'}</p>
          ) : (
            <select className="input" value={character.race} onChange={e => updateField('race', e.target.value)}>
              <option value="">Select…</option>
              {RACES.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          )}
        </div>

        {/* Background */}
        <div>
          <label className="label">Background</label>
          {readonly ? (
            <p className="text-ash-200 text-sm">{character.background || '—'}</p>
          ) : (
            <input
              className="input"
              value={character.background}
              placeholder="Acolyte"
              onChange={e => updateField('background', e.target.value)}
            />
          )}
        </div>

        {/* Alignment — fixed set of values */}
        <div>
          <label className="label">Alignment</label>
          {readonly ? (
            <p className="text-ash-200 text-sm">{character.alignment || '—'}</p>
          ) : (
            <select className="input" value={character.alignment} onChange={e => updateField('alignment', e.target.value)}>
              <option value="">Select…</option>
              {ALIGNMENTS.map(a => <option key={a} value={a}>{a}</option>)}
            </select>
          )}
        </div>

        {/* XP */}
        <div>
          <label className="label">Experience Points</label>
          {readonly ? (
            <p className="text-ash-200 text-sm">{character.experiencePoints ?? 0}</p>
          ) : (
            <input
              className="input font-mono"
              type="number" min={0}
              value={character.experiencePoints ?? 0}
              onChange={e => updateField('experiencePoints', parseInt(e.target.value) || 0)}
            />
          )}
        </div>
      </div>

      {/* Inspiration */}
      {!readonly && (
        <div>
          <label className="label">Inspiration</label>
          <button
            onClick={() => updateCharacter(character.id, { inspiration: !character.inspiration })}
            className={`px-3 py-1.5 rounded text-sm font-display tracking-wide transition-all ${
              character.inspiration
                ? 'bg-yellow-500/20 border border-yellow-500/50 text-yellow-400'
                : 'border border-obsidian-600 text-ash-500 hover:border-ash-500'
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
