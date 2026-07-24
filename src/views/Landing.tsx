import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { createParty, getPartyByCode, getPartiesForUser } from '../lib/db'
import { useAuth } from '../hooks/useAuth'
import type { Party, Member, GameSystem } from '../types'
import { SYSTEMS, partySystem } from '../types'
import bcrypt from 'bcryptjs'

function generateCode() { return Math.random().toString(36).substring(2, 8).toUpperCase() }

// ── Root ─────────────────────────────────────────────────────────────────────

export default function Landing() {
  const { user, loading, isAnonymous } = useAuth()

  if (loading) return <FullScreenLoader />

  // Anonymous users see the auth screen first
  if (isAnonymous) return <AuthScreen />

  // Signed-in users go straight to their dashboard
  return <Dashboard />
}

// ── Auth screen ───────────────────────────────────────────────────────────────

function AuthScreen() {
  const { signInEmail, signUpEmail, signInGoogle, isAnonymous } = useAuth()
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState<string | null>(null)

  async function handleEmail() {
    if (!email.trim() || !password.trim()) return
    if (mode === 'signup' && password !== confirm) { setError('Passwords do not match.'); return }
    setBusy(true); setError('')
    try {
      if (mode === 'signup') {
        await signUpEmail(email.trim(), password)
        setSuccess('Account created — welcome to Tavern!')
      } else {
        await signInEmail(email.trim(), password)
      }
    } catch (err: any) {
      const msg: Record<string, string> = {
        'auth/email-already-in-use': 'That email already has an account. Try signing in.',
        'auth/user-not-found':       'No account found with that email.',
        'auth/wrong-password':       'Incorrect password.',
        'auth/invalid-email':        'Please enter a valid email address.',
        'auth/weak-password':        'Password must be at least 6 characters.',
        'auth/invalid-credential':   'Incorrect email or password.',
      }
      setError(msg[err.code] ?? 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  async function handleGoogle() {
    setBusy(true); setError('')
    try {
      await signInGoogle()
      // Google sign-up and sign-in look the same to the user —
      // no separate success message needed, the redirect is instant
    } catch (err: any) {
      setError('Google sign-in failed. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-obsidian-950 flex flex-col items-center justify-center px-4">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-96 h-96 bg-ember-600/5 rounded-full blur-3xl" />
      </div>

      <main className="relative w-full max-w-sm animate-fade-in">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-obsidian-800 border border-obsidian-600 mb-4 ember-glow">
            <TavernIcon />
          </div>
          <h1 className="font-display text-3xl text-ash-100 mb-1">Tavern</h1>
          <p className="text-ash-400 text-sm">D&D 5e Companion</p>
        </div>

        <div className="card p-6 space-y-5">
          {/* Mode tabs */}
          <div className="flex border-b border-obsidian-700">
            <button className={`tab flex-1 ${mode === 'signin' ? 'tab-active' : ''}`} onClick={() => { setMode('signin'); setError('') }}>
              Sign In
            </button>
            <button className={`tab flex-1 ${mode === 'signup' ? 'tab-active' : ''}`} onClick={() => { setMode('signup'); setError('') }}>
              Create Account
            </button>
          </div>

          {/* Google */}
          <button
            className="w-full flex items-center justify-center gap-3 py-2 px-4 rounded border border-obsidian-600 hover:bg-obsidian-700 transition-colors text-ash-300 text-sm"
            onClick={handleGoogle}
            disabled={busy}
          >
            <GoogleIcon />
            Continue with Google
          </button>

          {/* Divider */}
          <div className="flex items-center gap-3">
            <div className="flex-1 border-t border-obsidian-700" />
            <span className="text-ash-400 text-xs">or</span>
            <div className="flex-1 border-t border-obsidian-700" />
          </div>

          {/* Email / password form */}
          <div className="space-y-3">
            <div>
              <label className="label" htmlFor="auth-email">Email</label>
              <input
                id="auth-email"
                className="input" type="email" placeholder="you@example.com"
                value={email} onChange={e => setEmail(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleEmail()}
              />
            </div>
            <div>
              <label className="label" htmlFor="auth-password">Password</label>
              <input
                id="auth-password"
                className="input" type="password" placeholder="••••••••"
                value={password} onChange={e => setPassword(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleEmail()}
              />
            </div>
            {mode === 'signup' && (
              <div className="animate-slide-up">
                <label className="label" htmlFor="auth-confirm-password">Confirm Password</label>
                <input
                  id="auth-confirm-password"
                  className="input" type="password" placeholder="••••••••"
                  value={confirm} onChange={e => setConfirm(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleEmail()}
                />
              </div>
            )}
          </div>

          {error && <p className="text-crimson-400 text-sm">{error}</p>}
          {success && (
            <div className="flex items-center gap-2 bg-jade-500/10 border border-jade-500/30 rounded px-3 py-2 animate-slide-up">
              <span className="text-jade-400 text-sm">✓</span>
              <p className="text-jade-400 text-sm">{success}</p>
            </div>
          )}

          {success ? (
            <div className="flex items-center justify-center gap-2 py-2">
              <div className="w-4 h-4 border-2 border-ember-500 border-t-transparent rounded-full animate-spin" />
              <span className="text-ash-400 text-sm font-display tracking-wider">Loading your dashboard…</span>
            </div>
          ) : (
            <button className="btn-primary w-full" onClick={handleEmail} disabled={busy || !email || !password}>
              {busy ? '…' : mode === 'signin' ? 'Sign In' : 'Create Account'}
            </button>
          )}
        </div>

        <p className="text-center text-ash-400 text-xs mt-4">
          Your characters and notes are tied to your account and accessible from any device.
        </p>
      </main>
    </div>
  )
}

// ── Dashboard (signed-in) ─────────────────────────────────────────────────────

type PartyEntry = { party: Party; member: Member; characterName?: string }

function Dashboard() {
  const { user, isAnonymous, signOut } = useAuth()
  const navigate = useNavigate()

  const [parties, setParties] = useState<PartyEntry[]>([])
  const [loadingParties, setLoadingParties] = useState(true)
  const [tab, setTab] = useState<'create' | 'join'>('join')
  const [partyName, setPartyName] = useState('')
  const [dmPassword, setDmPassword] = useState('')
  const [system, setSystem] = useState<GameSystem>('dnd5e')
  const [joinCode, setJoinCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!user) return
    getPartiesForUser(user.uid)
      .then(setParties)
      .finally(() => setLoadingParties(false))
  }, [user?.uid])

  async function handleCreate() {
    if (!user || !partyName.trim() || !dmPassword.trim()) return
    setBusy(true); setError('')
    try {
      const code = generateCode()
      const hash = await bcrypt.hash(dmPassword, 10)
      await createParty({ name: partyName.trim(), code, dmPasswordHash: hash, system, createdAt: Date.now() })
      navigate(`/party/${code}/join`)
    } catch { setError('Failed to create party. Please try again.') }
    finally { setBusy(false) }
  }

  async function handleJoin() {
    if (!joinCode.trim()) return
    setBusy(true); setError('')
    try {
      const party = await getPartyByCode(joinCode.trim())
      if (!party) { setError('Party not found. Check your code and try again.'); return }
      navigate(`/party/${party.code}/join`)
    } catch { setError('Something went wrong. Please try again.') }
    finally { setBusy(false) }
  }

  function enterParty(entry: PartyEntry) {
    const { party, member } = entry
    sessionStorage.setItem(`role_${party.code}`, member.role)
    sessionStorage.setItem(`uid_${party.code}`, user!.uid)
    localStorage.setItem(`role_${party.code}`, member.role)
    if (member.role === 'player') localStorage.setItem(`uid_${party.code}`, user!.uid)
    const path = member.role === 'dm'
      ? `/party/${party.code}/dm`
      : `/party/${party.code}/player/${user!.uid}`
    navigate(path)
  }

  const displayName = user?.displayName ?? user?.email?.split('@')[0] ?? 'Adventurer'

  return (
    <div className="min-h-screen bg-obsidian-950 flex flex-col items-center justify-start px-4 py-10">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-96 h-96 bg-ember-600/5 rounded-full blur-3xl" />
      </div>

      <div className="relative w-full max-w-lg animate-fade-in space-y-6">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-y-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-obsidian-800 border border-obsidian-600 ember-glow flex-shrink-0">
              <TavernIcon />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-xl text-ash-100">Tavern</h1>
              <p className="text-ash-400 text-xs truncate">Welcome back, {displayName}</p>
            </div>
          </div>
          <nav aria-label="Account" className="flex items-center gap-4">
            <a
              href="/characters"
              className="text-ash-400 hover:text-ash-300 text-xs transition-colors font-display tracking-wide"
            >
              My Characters
            </a>
            <button
              onClick={signOut}
              className="text-ash-400 hover:text-ash-400 text-xs transition-colors font-display tracking-wide"
            >
              Sign Out
            </button>
          </nav>
        </header>

        {/* My Parties */}
        <main className="space-y-6">
        <div>
          <p className="section-title">My Parties</p>
          {loadingParties ? (
            <div className="card-inner p-6 flex items-center justify-center">
              <div className="w-5 h-5 border-2 border-ember-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : parties.length === 0 ? (
            <div className="card-inner p-6 text-center">
              <p className="text-ash-400 text-sm">You haven&apos;t joined any parties yet.</p>
              <p className="text-ash-400 text-xs mt-1">Create one or join with a party code below.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {parties.map(({ party, member, characterName }) => (
                <button
                  key={party.id}
                  onClick={() => enterParty({ party, member, characterName })}
                  className="w-full card-inner p-3 text-left hover:bg-obsidian-700/50 transition-colors group"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-display text-sm text-ash-200 group-hover:text-ash-100 transition-colors">
                        {party.name}
                      </p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className={`text-xs font-display tracking-wide ${
                          member.role === 'dm' ? 'text-ember-400' : 'text-arcane-400'
                        }`}>
                          {member.role === 'dm' ? 'Dungeon Master' : 'Player'}
                        </span>
                        {characterName && (
                          <>
                            <span className="text-obsidian-600 text-xs">·</span>
                            <span className="text-ash-400 text-xs">{characterName}</span>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`font-display text-[10px] tracking-wide px-2 py-0.5 rounded-full border ${SYSTEMS[partySystem(party)].pill}`}>
                        {SYSTEMS[partySystem(party)].name}
                      </span>
                      <span className="font-mono text-xs text-ash-400 bg-obsidian-900 px-2 py-0.5 rounded">
                        {party.code}
                      </span>
                      <span className="text-ash-400 group-hover:text-ash-400 transition-colors text-sm">→</span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Create / Join */}
        <div className="card p-5">
          <div className="flex border-b border-obsidian-700 mb-5">
            <button className={`tab flex-1 ${tab === 'join' ? 'tab-active' : ''}`} onClick={() => { setTab('join'); setError('') }}>
              Join Party
            </button>
            <button className={`tab flex-1 ${tab === 'create' ? 'tab-active' : ''}`} onClick={() => { setTab('create'); setError('') }}>
              Create Party
            </button>
          </div>

          {tab === 'join' ? (
            <div className="space-y-4 animate-slide-up">
              <div>
                <label className="label" htmlFor="join-party-code">Party Code</label>
                <input
                  id="join-party-code"
                  className="input font-mono text-lg tracking-widest text-center uppercase"
                  placeholder="ABC123"
                  value={joinCode}
                  onChange={e => setJoinCode(e.target.value.toUpperCase())}
                  maxLength={6}
                  onKeyDown={e => e.key === 'Enter' && handleJoin()}
                />
              </div>
              {error && <p className="text-crimson-400 text-sm">{error}</p>}
              <button className="btn-primary w-full" onClick={handleJoin} disabled={busy || joinCode.length < 6}>
                {busy ? 'Looking up…' : 'Find Party'}
              </button>
            </div>
          ) : (
            <div className="space-y-4 animate-slide-up">
              <div>
                <label className="label" htmlFor="create-party-name">Party Name</label>
                <input id="create-party-name" className="input" placeholder="The Fellowship of the Ring" value={partyName} onChange={e => setPartyName(e.target.value)} />
              </div>
              <div>
                <label className="label" htmlFor="create-party-system">Game System</label>
                <select id="create-party-system" className="input" value={system} onChange={e => setSystem(e.target.value as GameSystem)}>
                  {(Object.keys(SYSTEMS) as GameSystem[]).map(id => (
                    <option key={id} value={id}>{SYSTEMS[id].name} — {SYSTEMS[id].tagline}</option>
                  ))}
                </select>
                <p className="text-ash-400 text-xs mt-1">This can&apos;t be changed later — it sets the character sheets for the whole party.</p>
              </div>
              <div>
                <label className="label" htmlFor="create-party-dm-password">DM Password</label>
                <input id="create-party-dm-password" className="input" type="password" placeholder="Only the DM needs this" value={dmPassword} onChange={e => setDmPassword(e.target.value)} />
                <p className="text-ash-400 text-xs mt-1">Players don&apos;t need a password — only DM access requires it.</p>
              </div>
              {error && <p className="text-crimson-400 text-sm">{error}</p>}
              <button className="btn-primary w-full" onClick={handleCreate} disabled={busy || !partyName.trim() || !dmPassword.trim()}>
                {busy ? 'Creating…' : 'Create Party'}
              </button>
            </div>
          )}
        </div>
        </main>
      </div>
    </div>
  )
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function TavernIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-ember-400">
      <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
      <polyline points="9 22 9 12 15 12 15 22" />
    </svg>
  )
}

function GoogleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
    </svg>
  )
}

function FullScreenLoader() {
  return (
    <div className="min-h-screen bg-obsidian-950 flex items-center justify-center">
      <div className="text-center">
        <div className="w-8 h-8 border-2 border-ember-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-ash-400 font-display text-sm tracking-wider">Entering the Tavern…</p>
      </div>
    </div>
  )
}
