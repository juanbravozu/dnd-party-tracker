import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getPartyByCode, joinParty, getMemberRecord, writeMembership } from '../lib/db'
import { useAuth } from '../hooks/useAuth'
import type { Party } from '../types'
import { SYSTEMS, partySystem } from '../types'
import bcrypt from 'bcryptjs'

export default function JoinView() {
  const { code } = useParams<{ code: string }>()
  const { user, loading } = useAuth()
  const navigate = useNavigate()

  const [party, setParty] = useState<Party | null>(null)
  const [fetching, setFetching] = useState(true)
  const [displayName, setDisplayName] = useState('')
  const [role, setRole] = useState<'player' | 'dm'>('player')
  const [dmPassword, setDmPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!code) return
    getPartyByCode(code).then(p => { setParty(p); setFetching(false) })
  }, [code])

  // If user already has a membership for this party, redirect them directly
  useEffect(() => {
    if (!user || !party || user.isAnonymous) return
    getMemberRecord(party.id, user.uid).then(member => {
      if (!member) return
      persistSession(party.code, member.role, user.uid)
      const path = member.role === 'dm'
        ? `/party/${party.code}/dm`
        : `/party/${party.code}/player/${user.uid}`
      navigate(path, { replace: true })
    })
  }, [user, party])

  function persistSession(code: string, role: string, uid: string) {
    sessionStorage.setItem(`role_${code}`, role)
    sessionStorage.setItem(`uid_${code}`, uid)
    localStorage.setItem(`role_${code}`, role)
    if (role === 'player') localStorage.setItem(`uid_${code}`, uid)
  }

  async function handleJoin() {
    if (!user || !party || !displayName.trim()) return
    setBusy(true); setError('')

    try {
      if (role === 'dm') {
        const valid = await bcrypt.compare(dmPassword, party.dmPasswordHash)
        if (!valid) { setError('Incorrect DM password.'); setBusy(false); return }
      }

      const member = {
        userId: user.uid,
        role,
        displayName: displayName.trim(),
        joinedAt: Date.now(),
      }

      await joinParty(party.id, member)
      await writeMembership(party.id, member)

      persistSession(party.code, role, user.uid)

      const path = role === 'dm'
        ? `/party/${party.code}/dm`
        : `/party/${party.code}/player/${user.uid}`
      navigate(path)
    } catch(e) {
      console.error(e)
      setError('Failed to join. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  if (loading || fetching) return <FullScreenLoader text="Finding your party…" />
  if (!party) return (
    <div className="min-h-screen bg-obsidian-950 flex items-center justify-center">
      <div className="card p-8 text-center max-w-sm">
        <p className="font-display text-xl text-crimson-400 mb-2">Party Not Found</p>
        <p className="text-ash-400 text-sm mb-4">The code <span className="font-mono text-ash-200">{code}</span> doesn&apos;t match any party.</p>
        <button className="btn-primary" onClick={() => navigate('/')}>Back to Home</button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-obsidian-950 flex flex-col items-center justify-center px-4">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-96 h-96 bg-arcane-500/5 rounded-full blur-3xl" />
      </div>

      <main className="relative w-full max-w-md animate-fade-in">
        <div className="text-center mb-8">
          <p className="text-ash-400 text-sm font-display tracking-widest uppercase mb-1">Joining</p>
          <h1 className="font-display text-3xl text-ash-100">{party.name}</h1>
          <div className="flex items-center justify-center gap-2 mt-2">
            <span className="font-mono text-sm text-ash-400 bg-obsidian-800 px-3 py-1 rounded border border-obsidian-700">
              {party.code}
            </span>
            <span className={`font-display text-xs tracking-wide px-3 py-1 rounded-full border ${SYSTEMS[partySystem(party)].pill}`}>
              {SYSTEMS[partySystem(party)].name}
            </span>
          </div>
        </div>

        <div className="card p-6 space-y-5">
          <div>
            <label className="label" htmlFor="join-display-name">Your Name</label>
            <input id="join-display-name" className="input" placeholder="Gandalf the Grey" value={displayName} onChange={e => setDisplayName(e.target.value)} />
          </div>

          <div>
            <p className="label" id="join-role-label">I am joining as…</p>
            <div className="grid grid-cols-2 gap-3" role="group" aria-labelledby="join-role-label">
              <RoleCard active={role === 'player'} onClick={() => { setRole('player'); setError('') }} icon="⚔️" title="Player" desc="Manage my character" />
              <RoleCard active={role === 'dm'} onClick={() => { setRole('dm'); setError('') }} icon="📖" title="Dungeon Master" desc="Run the session" />
            </div>
          </div>

          {role === 'dm' && (
            <div className="animate-slide-up">
              <label className="label" htmlFor="join-dm-password">DM Password</label>
              <input id="join-dm-password" className="input" type="password" placeholder="••••••••" value={dmPassword} onChange={e => setDmPassword(e.target.value)} />
            </div>
          )}

          {error && <p className="text-crimson-400 text-sm">{error}</p>}

          <button
            className="btn-primary w-full"
            onClick={handleJoin}
            disabled={busy || !displayName.trim() || (role === 'dm' && !dmPassword)}
          >
            {busy ? 'Entering…' : 'Enter the Tavern'}
          </button>

          {role === 'player' && (
            <p className="text-center text-ash-400 text-xs">
              The General View is at <span className="font-mono text-ash-400">/party/{party.code}/general</span>
            </p>
          )}
        </div>
      </main>
    </div>
  )
}

function RoleCard({ active, onClick, icon, title, desc }: {
  active: boolean; onClick: () => void; icon: string; title: string; desc: string
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`p-4 rounded-lg border text-left transition-all duration-150 ${
        active ? 'bg-obsidian-700 border-ember-500 ember-glow' : 'bg-obsidian-900 border-obsidian-600 hover:border-obsidian-500'
      }`}
    >
      <span className="text-2xl block mb-1">{icon}</span>
      <p className={`font-display text-sm tracking-wide ${active ? 'text-ash-100' : 'text-ash-300'}`}>{title}</p>
      <p className="text-ash-400 text-xs mt-0.5">{desc}</p>
    </button>
  )
}

function FullScreenLoader({ text }: { text: string }) {
  return (
    <div className="min-h-screen bg-obsidian-950 flex items-center justify-center">
      <div className="text-center">
        <div className="w-8 h-8 border-2 border-ember-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-ash-400 font-display text-sm tracking-wider">{text}</p>
      </div>
    </div>
  )
}
