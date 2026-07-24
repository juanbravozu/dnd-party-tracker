import { useState, useRef, useEffect } from 'react'
import { useAuth } from '../../hooks/useAuth'

export default function AccountMenu() {
  const { user, isAnonymous, signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  // Close on outside click
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  if (!user) return null

  const displayEmail = user.email ?? null
  const displayName = user.displayName ?? null
  const initials = displayName
    ? displayName.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)
    : displayEmail
      ? displayEmail[0].toUpperCase()
      : '?'

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(v => !v)}
        className={`flex items-center gap-2 px-2 py-1 rounded transition-colors ${
          open ? 'bg-obsidian-700' : 'hover:bg-obsidian-700/60'
        }`}
        title={isAnonymous ? 'Anonymous — click to sign in' : (displayEmail ?? 'Account')}
      >
        {/* Avatar */}
        <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-display font-semibold ${
          isAnonymous
            ? 'bg-obsidian-700 border border-obsidian-500 text-ash-400'
            : 'bg-ember-600 text-white'
        }`}>
          {isAnonymous ? '?' : initials}
        </div>
        {/* Email — hidden on small screens */}
        {!isAnonymous && (
          <span className="text-ash-400 text-xs hidden sm:block max-w-32 truncate">
            {displayName ?? displayEmail}
          </span>
        )}
        <svg className="w-3 h-3 text-ash-400" viewBox="0 0 12 12" fill="currentColor">
          <path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1 z-50 bg-obsidian-800 border border-obsidian-600 rounded-lg shadow-xl w-56 animate-slide-up">
          {/* Account info */}
          <div className="px-3 py-2.5 border-b border-obsidian-700">
            {isAnonymous ? (
              <div>
                <p className="text-ash-400 text-xs font-display tracking-wider">Anonymous Session</p>
                <p className="text-ash-400 text-xs mt-0.5">Sign in to access your characters across devices</p>
              </div>
            ) : (
              <div>
                {displayName && <p className="text-ash-200 text-sm font-display">{displayName}</p>}
                {displayEmail && <p className="text-ash-400 text-xs mt-0.5 truncate">{displayEmail}</p>}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="p-1">
            <a
              href="/"
              className="flex items-center gap-2 px-3 py-2 text-sm text-ash-300 hover:bg-obsidian-700 rounded transition-colors w-full text-left"
              onClick={() => setOpen(false)}
            >
              <span>🏠</span> My Parties
            </a>

            {!isAnonymous && (
              <a
                href="/characters"
                className="flex items-center gap-2 px-3 py-2 text-sm text-ash-300 hover:bg-obsidian-700 rounded transition-colors w-full text-left"
                onClick={() => setOpen(false)}
              >
                <span>🎭</span> My Characters
              </a>
            )}

            {isAnonymous ? (
              <a
                href="/"
                className="flex items-center gap-2 px-3 py-2 text-sm text-ember-400 hover:bg-obsidian-700 rounded transition-colors w-full text-left"
                onClick={() => setOpen(false)}
              >
                <span>→</span> Sign in / Create Account
              </a>
            ) : (
              <button
                className="flex items-center gap-2 px-3 py-2 text-sm text-ash-400 hover:bg-obsidian-700 hover:text-crimson-400 rounded transition-colors w-full text-left"
                onClick={async () => { setOpen(false); await signOut() }}
              >
                <span>↩</span> Sign Out
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
