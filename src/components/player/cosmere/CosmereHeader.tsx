import { useState, useRef } from 'react'
import type { Character, CosmereData } from '../../../types'
import { TOKEN_DEFAULT_COLORS, blankCosmereData } from '../../../types'
import { updateCharacter } from '../../../lib/db'
import { ref as storageRef, uploadBytesResumable, getDownloadURL } from 'firebase/storage'
import { storage } from '../../../lib/firebase'
import NumInput from '../../shared/NumInput'

interface Props { character: Character; readonly?: boolean }

const ANCESTRIES = [
  'Human', 'Singer', 'Other',
]

function genId() { return Math.random().toString(36).slice(2, 9) }

function getDefaultTokenColor(userId: string): string {
  const hash = userId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
  return TOKEN_DEFAULT_COLORS[hash % TOKEN_DEFAULT_COLORS.length]
}

export default function CosmereHeader({ character, readonly = false }: Props) {
  const [uploadingToken, setUploadingToken] = useState(false)
  const tokenFileRef = useRef<HTMLInputElement>(null)
  const cosmere: CosmereData = { ...blankCosmereData(), ...character.cosmere }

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

  async function updateName(value: string) {
    await updateCharacter(character.id, { name: value })
  }

  async function updateCosmere(patch: Partial<CosmereData>) {
    await updateCharacter(character.id, { cosmere: { ...cosmere, ...patch } })
  }

  async function updateLevel(value: number) {
    await updateCharacter(character.id, { level: Math.max(1, value) })
  }

  const tokenColor = character.tokenColor ?? getDefaultTokenColor(character.userId)
  const initial = (character.name?.[0] ?? '?').toUpperCase()

  return (
    <div className="card-inner p-4 space-y-4">
      {/* Token avatar */}
      <div className="flex items-center gap-4">
        <div className="relative flex-shrink-0">
          {readonly ? (
            <div className="w-14 h-14 rounded-full overflow-hidden border-2 border-obsidian-600 flex items-center justify-center text-xl font-display font-bold" style={{ background: character.tokenImageUrl ? undefined : tokenColor }}>
              {character.tokenImageUrl ? (
                <img src={character.tokenImageUrl} alt="Token" className="w-full h-full object-cover" />
              ) : (
                <span className="text-white/90">{initial}</span>
              )}
            </div>
          ) : (
            <button
              type="button"
              className="w-14 h-14 rounded-full overflow-hidden border-2 border-obsidian-600 flex items-center justify-center text-xl font-display font-bold group hover:border-ember-500 transition-colors"
              style={{ background: character.tokenImageUrl ? undefined : tokenColor }}
              onClick={() => tokenFileRef.current?.click()}
              aria-label={character.tokenImageUrl ? 'Change token image' : 'Upload token image'}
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
            </button>
          )}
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
          <h2 className="font-display text-2xl text-ash-100">{character.name || 'Unnamed Radiant'}</h2>
        ) : (
          <input
            className="bg-transparent border-b-2 border-obsidian-600 focus:border-ember-500 outline-none
                       font-display text-2xl text-ash-100 w-full pb-1 placeholder-ash-600"
            value={character.name}
            placeholder="Character Name"
            aria-label="Character Name"
            onChange={e => updateName(e.target.value)}
          />
        )}
      </div>

      {/* Path, Ancestry, Level */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <div>
          <label className="label" htmlFor="cosmere-path">Path</label>
          {readonly ? (
            <p className="text-ash-200 text-sm">{cosmere.path || '—'}</p>
          ) : (
            <input
              id="cosmere-path"
              className="input"
              value={cosmere.path}
              placeholder="e.g. Windrunner"
              onChange={e => updateCosmere({ path: e.target.value })}
            />
          )}
        </div>

        <div>
          <label className="label" htmlFor="cosmere-ancestry">Ancestry</label>
          {readonly ? (
            <p className="text-ash-200 text-sm">{cosmere.ancestry || '—'}</p>
          ) : (
            <select id="cosmere-ancestry" className="input" value={cosmere.ancestry} onChange={e => updateCosmere({ ancestry: e.target.value })}>
              <option value="">Select…</option>
              {ANCESTRIES.map(a => <option key={a} value={a}>{a}</option>)}
            </select>
          )}
        </div>

        <div>
          <label className="label" htmlFor="cosmere-level">Level</label>
          {readonly ? (
            <p className="text-ash-200 text-sm">{character.level}</p>
          ) : (
            <NumInput
              id="cosmere-level"
              className="input text-center font-mono"
              min={1}
              value={character.level}
              onCommit={updateLevel}
            />
          )}
        </div>
      </div>

      {/* Purpose & Obstacle */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="cosmere-purpose">Purpose</label>
          {readonly ? (
            <p className="text-ash-300 text-sm whitespace-pre-wrap">{cosmere.purpose || '—'}</p>
          ) : (
            <input
              id="cosmere-purpose"
              className="input"
              value={cosmere.purpose}
              placeholder="Your driving purpose…"
              onChange={e => updateCosmere({ purpose: e.target.value })}
            />
          )}
        </div>
        <div>
          <label className="label" htmlFor="cosmere-obstacle">Obstacle</label>
          {readonly ? (
            <p className="text-ash-300 text-sm whitespace-pre-wrap">{cosmere.obstacle || '—'}</p>
          ) : (
            <input
              id="cosmere-obstacle"
              className="input"
              value={cosmere.obstacle}
              placeholder="What stands in your way…"
              onChange={e => updateCosmere({ obstacle: e.target.value })}
            />
          )}
        </div>
      </div>
    </div>
  )
}
