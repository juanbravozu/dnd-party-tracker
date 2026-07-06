import { useState, useEffect, useRef } from 'react'
import type { NoteEntry, NoteSort } from '../../types'
import { createNote, updateNote, deleteNote, subscribeNotes } from '../../lib/db'
import MarkdownEditor from './MarkdownEditor'
import MarkdownRenderer from './MarkdownRenderer'

interface Props {
  ownerId: string
  ownerType: 'character' | 'dm'
  partyId: string
  readonly?: boolean
}

export default function NotesList({ ownerId, ownerType, partyId, readonly = false }: Props) {
  const [notes, setNotes] = useState<NoteEntry[]>([])
  const [sort, setSort] = useState<NoteSort>('updatedAt')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [activeId, setActiveId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const unsub = subscribeNotes(ownerId, entries => {
      setNotes(entries)
      setLoading(false)
    })
    return unsub
  }, [ownerId])

  // Sorted view
  const sorted = [...notes].sort((a, b) => {
    let cmp = 0
    if (sort === 'title') cmp = a.title.localeCompare(b.title)
    else if (sort === 'createdAt') cmp = a.createdAt - b.createdAt
    else cmp = a.updatedAt - b.updatedAt
    return sortDir === 'asc' ? cmp : -cmp
  })

  const active = notes.find(n => n.id === activeId) ?? null

  function toggleSort(field: NoteSort) {
    if (sort === field) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSort(field); setSortDir('desc') }
  }

  async function handleCreate() {
    if (!newTitle.trim()) return
    const id = await createNote({
      ownerId, ownerType, partyId,
      title: newTitle.trim(),
      content: '',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    })
    setNewTitle('')
    setCreating(false)
    setActiveId(id)
  }

  async function handleDelete(id: string) {
    await deleteNote(id)
    if (activeId === id) setActiveId(null)
    setConfirmDelete(null)
  }

  function formatDate(ts: number) {
    const d = new Date(ts)
    const now = new Date()
    const diffMs = now.getTime() - d.getTime()
    const diffMins = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMins / 60)
    const diffDays = Math.floor(diffHours / 24)
    if (diffMins < 1) return 'just now'
    if (diffMins < 60) return `${diffMins}m ago`
    if (diffHours < 24) return `${diffHours}h ago`
    if (diffDays < 7) return `${diffDays}d ago`
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  }

  const SortBtn = ({ field, label }: { field: NoteSort; label: string }) => (
    <button
      onClick={() => toggleSort(field)}
      className={`text-xs px-2 py-0.5 rounded transition-colors font-display tracking-wide ${
        sort === field
          ? 'bg-obsidian-700 text-ash-200'
          : 'text-ash-500 hover:text-ash-300'
      }`}
    >
      {label}{sort === field ? (sortDir === 'desc' ? ' ↓' : ' ↑') : ''}
    </button>
  )

  if (loading) return (
    <div className="flex items-center justify-center py-12">
      <div className="w-6 h-6 border-2 border-ember-500 border-t-transparent rounded-full animate-spin" />
    </div>
  )

  // If a note is open, show the editor full-width
  if (active) {
    return (
      <NoteEditor
        note={active}
        readonly={readonly}
        onBack={() => setActiveId(null)}
        formatDate={formatDate}
      />
    )
  }

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Header row */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-1.5">
          <span className="text-ash-500 text-xs font-display tracking-wider mr-1">Sort:</span>
          <SortBtn field="updatedAt" label="Updated" />
          <SortBtn field="createdAt" label="Created" />
          <SortBtn field="title"     label="A–Z" />
        </div>
        {!readonly && (
          <button className="btn-primary text-xs px-3 py-1.5" onClick={() => setCreating(true)}>
            + New Entry
          </button>
        )}
      </div>

      {/* New entry form */}
      {creating && (
        <div className="card-inner p-3 animate-slide-up">
          <label className="label">Entry Title</label>
          <div className="flex gap-2 mt-1">
            <input
              className="input flex-1"
              placeholder="Session 4 — The Cursed Tomb"
              value={newTitle}
              onChange={e => setNewTitle(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') handleCreate()
                if (e.key === 'Escape') { setCreating(false); setNewTitle('') }
              }}
              autoFocus
            />
            <button className="btn-primary px-4" onClick={handleCreate} disabled={!newTitle.trim()}>
              Create
            </button>
            <button className="btn-ghost px-3" onClick={() => { setCreating(false); setNewTitle('') }}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Notes list */}
      {sorted.length === 0 && !creating ? (
        <div className="card-inner p-8 text-center">
          <p className="text-ash-500 text-sm">No entries yet.</p>
          <p className="text-ash-600 text-xs mt-1">
            Create your first entry to start taking notes.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {sorted.map(note => (
            <div key={note.id}>
              {/* Delete confirmation inline */}
              {confirmDelete === note.id ? (
                <div className="card-inner p-3 border-crimson-700/50 animate-slide-up">
                  <p className="text-ash-300 text-sm mb-3">
                    Delete <span className="text-ash-100 font-display">&quot;{note.title}&quot;</span>? This cannot be undone.
                  </p>
                  <div className="flex gap-2">
                    <button
                      className="btn-danger flex-1 text-xs"
                      onClick={() => handleDelete(note.id)}
                    >
                      Yes, delete
                    </button>
                    <button
                      className="btn-ghost flex-1 text-xs"
                      onClick={() => setConfirmDelete(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  className="w-full card-inner p-3 text-left hover:bg-obsidian-700/50 transition-colors group"
                  onClick={() => setActiveId(note.id)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-sm text-ash-200 truncate group-hover:text-ash-100 transition-colors">
                        {note.title}
                      </p>
                      <p className="text-ash-600 text-xs mt-0.5 truncate">
                        {note.content
                          // Strip markdown for preview
                          ? note.content.replace(/#{1,6}\s|[*_`~>-]+|\[|\]/g, '').slice(0, 80)
                          : <span className="italic">Empty</span>
                        }
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className="text-ash-600 text-xs">{formatDate(note.updatedAt)}</span>
                      {!readonly && (
                        <button
                          className="text-ash-700 hover:text-crimson-400 text-xs transition-colors opacity-0 group-hover:opacity-100"
                          onClick={e => { e.stopPropagation(); setConfirmDelete(note.id) }}
                          title="Delete entry"
                        >
                          🗑
                        </button>
                      )}
                    </div>
                  </div>
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ─── Individual note editor ────────────────────────────────────────────────

interface EditorProps {
  note: NoteEntry
  readonly: boolean
  onBack: () => void
  formatDate: (ts: number) => string
}

function NoteEditor({ note, readonly, onBack, formatDate }: EditorProps) {
  const [title, setTitle] = useState(note.title)
  const [content, setContent] = useState(note.content)
  const [saving, setSaving] = useState(false)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Auto-save content with debounce
  function scheduleContentSave(newContent: string) {
    setContent(newContent)
    if (saveTimer.current) clearTimeout(saveTimer.current)
    setSaving(true)
    saveTimer.current = setTimeout(async () => {
      await updateNote(note.id, { content: newContent })
      setSaving(false)
    }, 800)
  }

  async function saveTitle() {
    const trimmed = title.trim()
    if (!trimmed || trimmed === note.title) return
    await updateNote(note.id, { title: trimmed })
  }

  // Cleanup timer on unmount
  useEffect(() => () => { if (saveTimer.current) clearTimeout(saveTimer.current) }, [])

  return (
    <div className="space-y-3 animate-fade-in">
      {/* Back + meta */}
      <div className="flex items-center gap-3">
        <button
          className="text-ash-500 hover:text-ash-200 text-sm transition-colors font-display tracking-wide flex items-center gap-1"
          onClick={onBack}
        >
          ← All Entries
        </button>
        <span className="text-obsidian-600">|</span>
        <span className="text-ash-600 text-xs">
          Created {formatDate(note.createdAt)} · Updated {formatDate(note.updatedAt)}
        </span>
      </div>

      {/* Title */}
      {readonly ? (
        <h3 className="font-display text-xl text-ash-100">{note.title}</h3>
      ) : (
        <input
          className="bg-transparent border-b-2 border-obsidian-700 focus:border-ember-500 outline-none
                     font-display text-xl text-ash-100 w-full pb-1 placeholder-ash-600"
          value={title}
          placeholder="Entry title"
          onChange={e => setTitle(e.target.value)}
          onBlur={saveTitle}
        />
      )}

      {/* Editor or readonly view */}
      {readonly ? (
        <div className="card-inner p-4">
          {content.trim()
            ? <MarkdownRenderer content={content} />
            : <p className="text-ash-600 text-sm italic">Empty entry.</p>
          }
        </div>
      ) : (
        <div className="card-inner p-4">
          <MarkdownEditor
            value={content}
            onChange={scheduleContentSave}
            placeholder="Start writing… Use the toolbar above for formatting."
            minHeight="320px"
            saving={saving}
          />
        </div>
      )}
    </div>
  )
}
