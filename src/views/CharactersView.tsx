import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { subscribeMyCharacters, createCharacter, deleteCharacter, getParty } from '../lib/db'
import type { Character, GameSystem, Party } from '../types'
import { SYSTEMS, characterSystem, blankCharacter } from '../types'
import AccountMenu from '../components/shared/AccountMenu'

export default function CharactersView() {
  const { user, loading, isAnonymous } = useAuth()
  const navigate = useNavigate()

  const [characters, setCharacters] = useState<Character[] | undefined>(undefined)
  const [partiesById, setPartiesById] = useState<Record<string, Party>>({})
  const [creatingSystem, setCreatingSystem] = useState<GameSystem | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  useEffect(() => {
    if (!loading && isAnonymous) navigate('/', { replace: true })
  }, [isAnonymous, loading])

  useEffect(() => {
    if (!user) return
    return subscribeMyCharacters(user.uid, setCharacters)
  }, [user?.uid])

  useEffect(() => {
    const missing = Array.from(new Set(
      (characters ?? []).filter(c => c.partyId && !(c.partyId in partiesById)).map(c => c.partyId as string)
    ))
    if (missing.length === 0) return
    let cancelled = false
    Promise.all(missing.map(id => getParty(id))).then(results => {
      if (cancelled) return
      setPartiesById(prev => {
        const next = { ...prev }
        results.forEach((p, i) => { if (p) next[missing[i]] = p })
        return next
      })
    })
    return () => { cancelled = true }
  }, [characters])

  async function handleCreate() {
    if (!user || !creatingSystem) return
    setBusy(true)
    try {
      const id = await createCharacter(blankCharacter(user.uid, undefined, creatingSystem))
      navigate(`/character/${id}`)
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete(id: string) {
    setBusy(true)
    try {
      await deleteCharacter(id)
      setConfirmDelete(null)
    } finally {
      setBusy(false)
    }
  }

  function levelLine(c: Character): string {
    const system = characterSystem(c)
    const labels = SYSTEMS[system].labels
    const klass = system === 'cosmere' ? (c.cosmere?.path || 'Radiant') : (c.class || 'Adventurer')
    return `${labels.level} ${c.level} ${klass}`
  }

  function openCharacter(c: Character) {
    const party = c.partyId ? partiesById[c.partyId] : undefined
    if (party) { navigate(`/party/${party.code}/player/${c.userId}`); return }
    navigate(`/character/${c.id}`)
  }

  if (loading || !user) return <FullScreenLoader />

  return (
    <div className="min-h-screen bg-obsidian-950 flex flex-col items-center justify-start px-4 py-10">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-96 h-96 bg-arcane-500/5 rounded-full blur-3xl" />
      </div>

      <div className="relative w-full max-w-lg animate-fade-in space-y-6">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-y-2">
          <div className="flex items-center gap-3 min-w-0">
            <a
              href="/"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-obsidian-800 border border-obsidian-600 text-ash-400 hover:text-ash-200 hover:border-obsidian-500 transition-colors"
              aria-label="Back to dashboard"
              title="Back to dashboard"
            >
              ←
            </a>
            <div className="min-w-0">
              <h1 className="font-display text-xl text-ash-100">My Characters</h1>
              <p className="text-ash-400 text-xs">Every character you&apos;ve created, in or out of a party</p>
            </div>
          </div>
          <AccountMenu />
        </header>

        {/* Character list */}
        <main className="space-y-6">
        {characters === undefined ? (
          <div className="card-inner p-6 flex items-center justify-center">
            <div className="w-5 h-5 border-2 border-ember-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : characters.length === 0 ? (
          <div className="card-inner p-6 text-center">
            <p className="text-ash-400 text-sm">You haven&apos;t created any characters yet.</p>
            <p className="text-ash-400 text-xs mt-1">Create one below — you can attach it to a party later.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {characters.map(c => (
              <div key={c.id} className="card-inner p-3">
                {confirmDelete === c.id ? (
                  <div>
                    <p className="text-ash-300 text-sm mb-3">
                      Delete <span className="text-ash-100 font-display">{c.name || 'this character'}</span>? This cannot be undone.
                    </p>
                    <div className="flex gap-2">
                      <button className="btn-danger flex-1 text-xs" onClick={() => handleDelete(c.id)} disabled={busy}>
                        Yes, delete
                      </button>
                      <button className="btn-ghost flex-1 text-xs" onClick={() => setConfirmDelete(null)}>
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => openCharacter(c)}
                    onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCharacter(c) } }}
                    className="w-full text-left hover:bg-obsidian-700/50 transition-colors group -m-3 p-3 rounded-lg cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-display text-sm text-ash-200 group-hover:text-ash-100 transition-colors truncate">
                          {c.name || 'Unnamed'}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-ash-400 text-xs">{levelLine(c)}</span>
                          <span className="text-obsidian-600 text-xs">·</span>
                          <span className="text-ash-400 text-xs">
                            {c.partyId ? (partiesById[c.partyId] ? `${partiesById[c.partyId].name} (${partiesById[c.partyId].code})` : '…') : 'Unassigned'}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className={`font-display text-[10px] tracking-wide px-2 py-0.5 rounded-full border ${SYSTEMS[characterSystem(c)].pill}`}>
                          {SYSTEMS[characterSystem(c)].name}
                        </span>
                        <button
                          onClick={e => { e.stopPropagation(); setConfirmDelete(c.id) }}
                          className="inline-flex items-center justify-center h-9 w-9 text-ash-400 hover:text-crimson-400 text-sm transition-colors opacity-0 group-hover:opacity-100 focus:opacity-100"
                          aria-label="Delete character"
                        >
                          🗑
                        </button>
                        <span className="text-ash-400 group-hover:text-ash-400 transition-colors text-sm">→</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Create character */}
        <div className="card p-5">
          <p className="section-title">Create a Character</p>
          <p className="text-ash-400 text-xs mb-4 -mt-2">Pick a game system to start a blank sheet. You can attach it to a party any time.</p>
          <div className="grid grid-cols-2 gap-3 mb-4">
            {(Object.keys(SYSTEMS) as GameSystem[]).map(id => (
              <button
                key={id}
                onClick={() => setCreatingSystem(id)}
                className={`p-4 rounded-lg border text-left transition-all duration-150 ${
                  creatingSystem === id ? 'bg-obsidian-700 border-ember-500 ember-glow' : 'bg-obsidian-900 border-obsidian-600 hover:border-obsidian-500'
                }`}
              >
                <p className={`font-display text-sm tracking-wide ${creatingSystem === id ? 'text-ash-100' : 'text-ash-300'}`}>
                  {SYSTEMS[id].name}
                </p>
                <p className="text-ash-400 text-xs mt-0.5">{SYSTEMS[id].tagline}</p>
              </button>
            ))}
          </div>
          <button className="btn-primary w-full" onClick={handleCreate} disabled={busy || !creatingSystem}>
            {busy ? 'Creating…' : 'Create Character'}
          </button>
        </div>
        </main>
      </div>
    </div>
  )
}

function FullScreenLoader() {
  return (
    <div className="min-h-screen bg-obsidian-950 flex items-center justify-center">
      <div className="text-center">
        <div className="w-8 h-8 border-2 border-ember-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-ash-400 font-display text-sm tracking-wider">Loading your characters…</p>
      </div>
    </div>
  )
}
