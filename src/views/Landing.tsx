import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createParty, getPartyByCode } from '../lib/db'
import { useAuth } from '../hooks/useAuth'
import bcrypt from 'bcryptjs'

function generateCode(): string {
  return Math.random().toString(36).substring(2, 8).toUpperCase()
}

export default function Landing() {
  const { user, loading } = useAuth()
  const navigate = useNavigate()

  const [tab, setTab] = useState<'create' | 'join'>('create')
  const [partyName, setPartyName] = useState('')
  const [dmPassword, setDmPassword] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function handleCreate() {
    if (!user || !partyName.trim() || !dmPassword.trim()) return
    setBusy(true); setError('')
    try {
      const code = generateCode()
      const hash = await bcrypt.hash(dmPassword, 10)
      await createParty({ name: partyName.trim(), code, dmPasswordHash: hash, createdAt: Date.now() })
      navigate(`/party/${code}/join`)
    } catch (e) {
      setError('Failed to create party. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  async function handleJoin() {
    if (!joinCode.trim()) return
    setBusy(true); setError('')
    try {
      const party = await getPartyByCode(joinCode.trim())
      if (!party) { setError('Party not found. Check your code and try again.'); return }
      navigate(`/party/${party.code}/join`)
    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <LoadingScreen />

  return (
    <div className="min-h-screen bg-obsidian-950 flex flex-col items-center justify-center px-4">
      {/* Background decoration */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-96 h-96 bg-ember-600/5 rounded-full blur-3xl" />
      </div>

      <div className="relative w-full max-w-md animate-fade-in">
        {/* Logo */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-obsidian-800 border border-obsidian-600 mb-4 ember-glow">
            <TavernIcon />
          </div>
          <h1 className="font-display text-3xl text-ash-100 mb-1">Tavern</h1>
          <p className="text-ash-500 text-sm font-body">D&D 5e Companion</p>
        </div>

        {/* Card */}
        <div className="card p-6">
          {/* Tabs */}
          <div className="flex border-b border-obsidian-700 mb-6">
            <button className={`tab flex-1 ${tab === 'create' ? 'tab-active' : ''}`} onClick={() => { setTab('create'); setError('') }}>
              Create Party
            </button>
            <button className={`tab flex-1 ${tab === 'join' ? 'tab-active' : ''}`} onClick={() => { setTab('join'); setError('') }}>
              Join Party
            </button>
          </div>

          {tab === 'create' ? (
            <div className="space-y-4 animate-slide-up">
              <div>
                <label className="label">Party Name</label>
                <input className="input" placeholder="The Fellowship of the Ring" value={partyName} onChange={e => setPartyName(e.target.value)} />
              </div>
              <div>
                <label className="label">DM Password</label>
                <input className="input" type="password" placeholder="Only the DM needs this" value={dmPassword} onChange={e => setDmPassword(e.target.value)} />
                <p className="text-ash-500 text-xs mt-1">Players don't need a password — only the DM access requires it.</p>
              </div>
              {error && <p className="text-crimson-400 text-sm">{error}</p>}
              <button className="btn-primary w-full mt-2" onClick={handleCreate} disabled={busy || !partyName.trim() || !dmPassword.trim()}>
                {busy ? 'Creating…' : 'Create Party'}
              </button>
            </div>
          ) : (
            <div className="space-y-4 animate-slide-up">
              <div>
                <label className="label">Party Code</label>
                <input
                  className="input font-mono text-lg tracking-widest text-center uppercase"
                  placeholder="ABC123"
                  value={joinCode}
                  onChange={e => setJoinCode(e.target.value.toUpperCase())}
                  maxLength={6}
                />
              </div>
              {error && <p className="text-crimson-400 text-sm">{error}</p>}
              <button className="btn-primary w-full" onClick={handleJoin} disabled={busy || joinCode.length < 6}>
                {busy ? 'Looking up…' : 'Find Party'}
              </button>
            </div>
          )}
        </div>

        <p className="text-center text-ash-600 text-xs mt-6">
          No account required — your identity is saved to this device
        </p>
      </div>
    </div>
  )
}

function TavernIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-ember-400">
      <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
      <polyline points="9 22 9 12 15 12 15 22" />
    </svg>
  )
}

function LoadingScreen() {
  return (
    <div className="min-h-screen bg-obsidian-950 flex items-center justify-center">
      <div className="text-center">
        <div className="w-8 h-8 border-2 border-ember-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-ash-500 font-display text-sm tracking-wider">Entering the Tavern…</p>
      </div>
    </div>
  )
}
