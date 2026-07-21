import { useState } from 'react'
import type { Character } from '../../types'
import { updateCharacter } from '../../lib/db'
import NotesList from '../notes/NotesList'

interface Props { character: Character; readonly?: boolean }

export default function NotesTab({ character, readonly = false }: Props) {
  const [backstory, setBackstory] = useState(character.backstory ?? '')
  const [backstorySaving, setBackstorySaving] = useState(false)
  const [backstoryTimer, setBackstoryTimer] = useState<ReturnType<typeof setTimeout> | null>(null)

  function handleBackstory(v: string) {
    setBackstory(v)
    if (backstoryTimer) clearTimeout(backstoryTimer)
    setBackstorySaving(true)
    setBackstoryTimer(setTimeout(async () => {
      await updateCharacter(character.id, { backstory: v })
      setBackstorySaving(false)
    }, 800))
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* ── Private Notes ── */}
      <div className="card-inner p-4">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="section-title mb-0">Private Notes</p>
            <p className="text-ash-600 text-xs mt-0.5">Only you can see these</p>
          </div>
        </div>
        <NotesList
          ownerId={character.userId}
          ownerType="character"
          partyId={character.partyId ?? ''}
          readonly={readonly}
        />
      </div>

      {/* ── Backstory ── */}
      <div className="card-inner p-4">
        <div className="flex items-center justify-between mb-1">
          <label className="label mb-0">Backstory</label>
          {backstorySaving && <span className="text-ash-600 text-xs">Saving…</span>}
        </div>
        <p className="text-ash-600 text-xs mb-3">Your character&apos;s history, personality, and bonds</p>
        {readonly ? (
          <p className="text-ash-300 text-sm whitespace-pre-wrap min-h-[6rem]">
            {character.backstory || '—'}
          </p>
        ) : (
          <textarea
            className="input resize-none h-48 font-body text-sm leading-relaxed"
            value={backstory}
            placeholder="Once upon a time, in a land far away…"
            onChange={e => handleBackstory(e.target.value)}
          />
        )}
      </div>
    </div>
  )
}
