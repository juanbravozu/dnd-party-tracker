import { useState, useCallback } from 'react'
import type { Character } from '../../types'
import { updateCharacter } from '../../lib/db'

interface Props { character: Character; readonly?: boolean }

export default function NotesTab({ character, readonly = false }: Props) {
  const [notesValue, setNotesValue] = useState(character.notes)
  const [backstoryValue, setBackstoryValue] = useState(character.backstory)
  const [saving, setSaving] = useState(false)

  // Debounced save
  const saveNotes = useCallback(async (notes: string, backstory: string) => {
    setSaving(true)
    await updateCharacter(character.id, { notes, backstory })
    setSaving(false)
  }, [character.id])

  function handleNotes(v: string) {
    setNotesValue(v)
    saveNotes(v, backstoryValue)
  }

  function handleBackstory(v: string) {
    setBackstoryValue(v)
    saveNotes(notesValue, v)
  }

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex items-center justify-between">
        <p className="section-title mb-0">Notes & Backstory</p>
        {saving && <span className="text-ash-600 text-xs">Saving…</span>}
      </div>

      <div className="card-inner p-4">
        <label className="label">Session Notes</label>
        <p className="text-ash-600 text-xs mb-2">Jot down important info from the current session</p>
        {readonly ? (
          <p className="text-ash-300 text-sm whitespace-pre-wrap min-h-[8rem]">{character.notes || '—'}</p>
        ) : (
          <textarea
            className="input resize-none h-48 font-body text-sm leading-relaxed"
            value={notesValue}
            placeholder="NPCs met, quests taken, clues found…"
            onChange={e => handleNotes(e.target.value)}
          />
        )}
      </div>

      <div className="card-inner p-4">
        <label className="label">Backstory</label>
        <p className="text-ash-600 text-xs mb-2">Your character's history and personality</p>
        {readonly ? (
          <p className="text-ash-300 text-sm whitespace-pre-wrap min-h-[8rem]">{character.backstory || '—'}</p>
        ) : (
          <textarea
            className="input resize-none h-64 font-body text-sm leading-relaxed"
            value={backstoryValue}
            placeholder="Once upon a time, in a land far away…"
            onChange={e => handleBackstory(e.target.value)}
          />
        )}
      </div>

      {!readonly && (
        <div className="card-inner p-4">
          <label className="label">Personality</label>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[
              { field: 'alignment' as keyof Character, label: 'Alignment', placeholder: 'Chaotic Good' },
              { field: 'background' as keyof Character, label: 'Background', placeholder: 'Folk Hero' },
            ].map(({ field, label, placeholder }) => (
              <div key={field}>
                <label className="label">{label}</label>
                <input
                  className="input"
                  value={character[field] as string}
                  placeholder={placeholder}
                  onChange={e => updateCharacter(character.id, { [field]: e.target.value })}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
