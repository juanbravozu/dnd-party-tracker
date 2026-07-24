import { useState } from 'react'
import type { MapToken, InitiativeEntry } from '../../types'

interface Props {
  token: MapToken
  initiativeEntries: InitiativeEntry[]
  isDM: boolean
  onUpdate: (id: string, patch: Partial<MapToken>) => void
  onDelete: (id: string) => void
  onClose: () => void
}

export default function TokenControlPanel({ token, initiativeEntries, isDM, onUpdate, onDelete, onClose }: Props) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [label, setLabel] = useState(token.label)

  function commitLabel() {
    const trimmed = label.trim()
    if (trimmed && trimmed !== token.label) onUpdate(token.id, { label: trimmed })
  }

  return (
    <div className="absolute top-3 right-3 z-30 w-52 bg-obsidian-800/95 border border-obsidian-600 rounded-lg shadow-xl backdrop-blur animate-fade-in">
      <div className="flex items-center justify-between px-3 pt-3 pb-2 border-b border-obsidian-700">
        <p className="font-display text-xs text-ash-300 tracking-wider truncate pr-2">
          {token.ownerType === 'player' ? '◉ Player Token' : '◉ Creature Token'}
        </p>
        <button onClick={onClose} className="text-ash-400 hover:text-ash-200 text-sm leading-none flex-shrink-0">✕</button>
      </div>

      <div className="p-3 space-y-3">
        {/* Label — DM editable */}
        {isDM ? (
          <div>
            <label className="label mb-1">Name</label>
            <input
              className="input text-sm w-full"
              value={label}
              onChange={e => setLabel(e.target.value)}
              onBlur={commitLabel}
              onKeyDown={e => { if (e.key === 'Enter') commitLabel() }}
            />
          </div>
        ) : (
          <p className="text-ash-200 text-sm font-display truncate">{token.label}</p>
        )}

        {/* Size slider */}
        <div>
          <label className="label mb-1">Size</label>
          <input
            type="range"
            min={0.02} max={0.12} step={0.005}
            value={token.size}
            onChange={e => onUpdate(token.id, { size: parseFloat(e.target.value) })}
            className="w-full accent-ember-500"
          />
          <div className="flex justify-between text-ash-400 text-xs mt-0.5">
            <span>S</span><span>M</span><span>L</span>
          </div>
        </div>

        {/* Initiative link — DM only */}
        {isDM && (
          <div>
            <label className="label mb-1">Link to Initiative</label>
            <select
              className="input text-sm w-full"
              value={token.initiativeEntryId ?? ''}
              onChange={e => onUpdate(token.id, { initiativeEntryId: e.target.value || null })}
            >
              <option value="">— None —</option>
              {initiativeEntries.map(entry => (
                <option key={entry.id} value={entry.id}>{entry.name}</option>
              ))}
            </select>
          </div>
        )}

        {/* Visibility — DM only */}
        {isDM && (
          <div className="flex items-center justify-between">
            <label className="label mb-0">Hidden from players</label>
            <button
              onClick={() => onUpdate(token.id, { hidden: !token.hidden })}
              className={`w-9 h-5 rounded-full transition-colors relative flex-shrink-0 ${
                token.hidden ? 'bg-ember-600' : 'bg-obsidian-600'
              }`}
            >
              <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all ${
                token.hidden ? 'translate-x-0.5' : 'left-0.5'
              }`} />
            </button>
          </div>
        )}

        {/* Delete — DM only */}
        {isDM && (
          confirmDelete ? (
            <div>
              <p className="text-ash-400 text-xs mb-2">Remove this token?</p>
              <div className="flex gap-1.5">
                <button className="btn-danger flex-1 text-xs py-1" onClick={() => onDelete(token.id)}>Remove</button>
                <button className="btn-ghost flex-1 text-xs py-1" onClick={() => setConfirmDelete(false)}>Cancel</button>
              </div>
            </div>
          ) : (
            <button
              className="btn-ghost w-full text-xs text-crimson-400 border-crimson-700/50 hover:border-crimson-500"
              onClick={() => setConfirmDelete(true)}
            >
              Remove Token
            </button>
          )
        )}
      </div>
    </div>
  )
}
