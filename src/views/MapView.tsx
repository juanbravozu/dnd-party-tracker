import { useState, useEffect, useCallback, useRef } from 'react'
import { useParams } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { PartyProvider, useParty } from '../hooks/useParty'
import {
  getPartyByCode, updateSession,
  subscribeDmTokenImages, addDmTokenImage, deleteDmTokenImage,
} from '../lib/db'
import type {
  Party, DrawTool, MapImage, MapStroke, MapToken, DmTokenImage, Character,
} from '../types'
import { TOKEN_DEFAULT_COLORS } from '../types'
import MapCanvas from '../components/map/MapCanvas'
import DmToolbar, { type DmPanel } from '../components/map/DmToolbar'
import DmMapsPanel from '../components/map/DmMapsPanel'
import DmTokensPanel from '../components/map/DmTokensPanel'
import TokenControlPanel from '../components/map/TokenControlPanel'
import MapInitiativePanel from '../components/map/MapInitiativePanel'

function genId() { return Math.random().toString(36).slice(2, 9) }

function getUserTokenColor(userId: string): string {
  const hash = userId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
  return TOKEN_DEFAULT_COLORS[hash % TOKEN_DEFAULT_COLORS.length]
}

export default function MapView() {
  const { code } = useParams<{ code: string }>()
  const { user, loading } = useAuth()
  const [party, setParty] = useState<Party | null>(null)
  const [fetching, setFetching] = useState(true)
  const [isDM, setIsDM] = useState(false)

  useEffect(() => {
    if (!code) return
    getPartyByCode(code).then(p => { setParty(p); setFetching(false) })
  }, [code])

  useEffect(() => {
    const role = sessionStorage.getItem(`role_${code}`)
    setIsDM(role === 'dm')
  }, [code])

  if (loading || fetching) return <Loader />
  if (!party || !user) return (
    <div className="min-h-screen bg-obsidian-950 flex items-center justify-center">
      <p className="text-ash-400">Party not found.</p>
    </div>
  )

  return (
    <PartyProvider partyId={party.id}>
      <MapRoom party={party} isDM={isDM} currentUserId={user.uid} />
    </PartyProvider>
  )
}

function MapRoom({ party, isDM, currentUserId }: { party: Party; isDM: boolean; currentUserId: string }) {
  const { session, partyId, characters } = useParty()

  // Drawing state
  const [activeTool, setActiveTool] = useState<DrawTool>('hand')
  const [activeColor, setActiveColor] = useState('#f1f0ee')
  const [activeWidth, setActiveWidth] = useState<number>(2)

  // Panel state (maps / tokens — rendered as flex siblings, no overflow issues)
  const [activePanel, setActivePanel] = useState<DmPanel>(null)

  // Token state
  const [selectedTokenId, setSelectedTokenId] = useState<string | null>(null)
  const [pendingTokenData, setPendingTokenData] = useState<{ imageUrl: string | null; label: string; color: string } | null>(null)
  const [playerMoveMode, setPlayerMoveMode] = useState(false)
  const [dmTokenImages, setDmTokenImages] = useState<DmTokenImage[]>([])

  // Initiative panel
  const [showInitiativePanel, setShowInitiativePanel] = useState(false)

  // Subscribe to DM token image pool
  useEffect(() => {
    return subscribeDmTokenImages(partyId, setDmTokenImages)
  }, [partyId])

  // DM keyboard shortcuts — uses refs so the effect never needs to re-register
  const activeToolRef = useRef(activeTool)
  useEffect(() => { activeToolRef.current = activeTool }, [activeTool])
  const spaceRestoredToolRef = useRef<DrawTool | null>(null)
  useEffect(() => {
    if (!isDM) return
    const TOOL_KEYS: Record<string, DrawTool> = {
      h: 'hand', p: 'pointer', d: 'pen', l: 'line', r: 'rect', o: 'circle', t: 'token',
    }
    function onKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.code === 'Space') {
        e.preventDefault()
        if (!e.repeat && activeToolRef.current !== 'hand') {
          spaceRestoredToolRef.current = activeToolRef.current
          setActiveTool('hand')
        }
        return
      }
      if (e.code === 'Backspace') { setActiveTool('eraser'); return }
      const t = TOOL_KEYS[e.key.toLowerCase()]
      if (t) setActiveTool(t)
    }
    function onKeyUp(e: KeyboardEvent) {
      if (e.code === 'Space' && spaceRestoredToolRef.current !== null) {
        setActiveTool(spaceRestoredToolRef.current)
        spaceRestoredToolRef.current = null
      }
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => { window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp) }
  }, [isDM])

  // Close player move mode + deselect when active map changes
  const prevMapId = useRef<string>('')
  useEffect(() => {
    const cur = session?.activeMapId ?? ''
    if (cur !== prevMapId.current) { setPlayerMoveMode(false); setSelectedTokenId(null) }
    prevMapId.current = cur
  }, [session?.activeMapId])

  // Auto-sync player token imageUrl when character's tokenImageUrl changes.
  // session?.tokens is intentionally NOT in the deps — including it would cause this
  // effect to re-fire on every token write, creating a circular write loop that reverts
  // position/visibility changes. We use a sessionRef so the closure always reads the
  // latest token array without making it a trigger.
  const sessionRef = useRef(session)
  useEffect(() => { sessionRef.current = session })
  useEffect(() => {
    const sess = sessionRef.current
    if (!sess?.activeMapId) return
    const myChar = characters.find((c: Character) => c.userId === currentUserId)
    if (!myChar) return
    const myToken = (sess.tokens ?? []).find(t => t.ownerId === currentUserId && t.mapId === sess.activeMapId)
    if (!myToken) return
    const newUrl = myChar.tokenImageUrl ?? null
    if (myToken.imageUrl !== newUrl) {
      const updated = (sess.tokens ?? []).map(t => t.id === myToken.id ? { ...t, imageUrl: newUrl } : t)
      updateSession(partyId, { tokens: updated })
    }
  }, [characters, session?.activeMapId, currentUserId, partyId])

  const maps: MapImage[]      = session?.maps ?? []
  const activeMapId: string   = session?.activeMapId ?? ''
  const strokes: MapStroke[]  = session?.strokes ?? []
  const ping                  = session?.ping ?? null
  const activeMap             = maps.find(m => m.id === activeMapId) ?? null
  const allTokens: MapToken[] = session?.tokens ?? []
  const mapTokens             = allTokens.filter(t => t.mapId === activeMapId)
  const initiative            = session?.initiative ?? []
  const currentTurnEntry      = session?.combatMode ? initiative[session.currentTurn] : null
  const activeInitiativeEntryId = currentTurnEntry?.id ?? null
  const allTokensHidden       = mapTokens.length > 0 && mapTokens.every(t => t.hidden)
  const myToken               = mapTokens.find(t => t.ownerId === currentUserId)
  const myChar                = characters.find((c: Character) => c.userId === currentUserId)
  const selectedToken         = mapTokens.find(t => t.id === selectedTokenId) ?? null
  const pendingTokenPlacement = !!pendingTokenData

  // ── Drawing handlers ────────────────────────────────────────────────────
  const handleStrokeComplete = useCallback(async (stroke: MapStroke) => {
    await updateSession(partyId, { strokes: [...strokes, stroke] })
  }, [strokes, partyId])

  const handleEraseStroke = useCallback(async (id: string) => {
    await updateSession(partyId, { strokes: strokes.filter(s => s.id !== id) })
  }, [strokes, partyId])

  const pingClearTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const handlePing = useCallback(async (x: number, y: number) => {
    const newPing = { x, y, id: genId(), sentAt: Date.now() }
    await updateSession(partyId, { ping: newPing })
    if (pingClearTimer.current) clearTimeout(pingClearTimer.current)
    pingClearTimer.current = setTimeout(() => updateSession(partyId, { ping: null }), 2500)
  }, [partyId])

  const handleMapUploaded = useCallback(async (map: MapImage) => {
    await updateSession(partyId, { maps: [...maps, map], activeMapId: map.id })
  }, [maps, partyId])

  const handleMapSelect = useCallback(async (id: string) => {
    await updateSession(partyId, { activeMapId: id })
  }, [partyId])

  const handleClearStrokes = useCallback(async () => {
    await updateSession(partyId, { strokes: [] })
  }, [partyId])

  // ── Token handlers ──────────────────────────────────────────────────────
  const handleTokenMove = useCallback(async (tokenId: string, x: number, y: number) => {
    const updated = allTokens.map(t => t.id === tokenId ? { ...t, x, y } : t)
    await updateSession(partyId, { tokens: updated })
  }, [allTokens, partyId])

  const handleTokenSelect = useCallback((token: MapToken | null) => {
    setSelectedTokenId(token?.id ?? null)
  }, [])

  const handleTokenPlace = useCallback(async (x: number, y: number) => {
    if (!pendingTokenData || !activeMapId) return
    const newToken: MapToken = {
      id: genId(),
      ownerId: currentUserId,
      ownerType: 'dm',
      label: pendingTokenData.label,
      imageUrl: pendingTokenData.imageUrl,
      defaultColor: pendingTokenData.color,
      x, y,
      size: 0.04,
      hidden: true,
      initiativeEntryId: null,
      mapId: activeMapId,
    }
    await updateSession(partyId, { tokens: [...allTokens, newToken] })
    setPendingTokenData(null)
    setSelectedTokenId(newToken.id)
  }, [pendingTokenData, activeMapId, allTokens, partyId, currentUserId])

  const handleTokenUpdate = useCallback(async (tokenId: string, patch: Partial<MapToken>) => {
    const updated = allTokens.map(t => t.id === tokenId ? { ...t, ...patch } : t)
    await updateSession(partyId, { tokens: updated })
  }, [allTokens, partyId])

  const handleTokenDelete = useCallback(async (tokenId: string) => {
    await updateSession(partyId, { tokens: allTokens.filter(t => t.id !== tokenId) })
    setSelectedTokenId(null)
  }, [allTokens, partyId])

  const handleToggleAllTokens = useCallback(async () => {
    const hide = !allTokensHidden
    const updated = allTokens.map(t => t.mapId === activeMapId ? { ...t, hidden: hide } : t)
    await updateSession(partyId, { tokens: updated })
  }, [allTokens, allTokensHidden, activeMapId, partyId])

  // ── DM token image pool ─────────────────────────────────────────────────
  async function handleDmTokenImageAdded(image: DmTokenImage) {
    await addDmTokenImage(image)
  }
  async function handleDmTokenImageDeleted(id: string) {
    await deleteDmTokenImage(id)
  }

  // ── Player token placement / move mode ─────────────────────────────────
  async function handlePlaceOrMoveToken() {
    if (!activeMapId) return
    if (myToken) {
      const entering = !playerMoveMode
      setPlayerMoveMode(entering)
      setSelectedTokenId(entering ? myToken.id : null)
      return
    }
    const initiativeEntry = session?.initiative.find(e => e.characterId === myChar?.id)
    const newToken: MapToken = {
      id: genId(),
      ownerId: currentUserId,
      ownerType: 'player',
      label: myChar?.name || 'Player',
      imageUrl: myChar?.tokenImageUrl ?? null,
      defaultColor: getUserTokenColor(currentUserId),
      x: 0.5, y: 0.5,
      size: 0.04,
      hidden: false,
      initiativeEntryId: initiativeEntry?.id ?? null,
      mapId: activeMapId,
    }
    await updateSession(partyId, { tokens: [...allTokens, newToken] })
    setSelectedTokenId(newToken.id)
    setPlayerMoveMode(true)
  }

  return (
    <div className="h-screen bg-obsidian-950 flex flex-col overflow-hidden">
      {/* Top bar */}
      <header className="flex-shrink-0 bg-obsidian-900/95 backdrop-blur border-b border-obsidian-700 px-4 py-2 flex flex-wrap items-center justify-between gap-2">
        {(() => {
          const role = localStorage.getItem(`role_${party.code}`)
          const uid  = localStorage.getItem(`uid_${party.code}`)
          const backLink = role === 'dm'
            ? { href: `/party/${party.code}/dm`, label: '← DM View' }
            : uid ? { href: `/party/${party.code}/player/${uid}`, label: '← My Character' } : null
          return (
            <div className="flex items-center gap-3 min-w-0">
              <nav aria-label="Map navigation" className="flex items-center gap-3">
                {backLink && (
                  <>
                    <a href={backLink.href} className="text-ash-400 hover:text-ash-300 text-sm transition-colors font-display tracking-wide whitespace-nowrap">
                      {backLink.label}
                    </a>
                    <span className="text-obsidian-600">|</span>
                  </>
                )}
                <a href={`/party/${party.code}/general`} className="text-ash-400 hover:text-ash-300 text-sm transition-colors font-display tracking-wide whitespace-nowrap">
                  General View
                </a>
              </nav>
              <span className="text-obsidian-600">|</span>
              <h1 className="font-display text-sm text-ash-200 truncate">{party.name} — Map</h1>
              {activeMap && <span className="text-ash-400 text-xs truncate max-w-28 hidden sm:block">{activeMap.name}</span>}
            </div>
          )
        })()}

        <div className="flex items-center gap-2 flex-shrink-0">
          {/* Player: place/move token */}
          {!isDM && activeMapId && (
            <button
              onClick={handlePlaceOrMoveToken}
              className={`text-xs px-2.5 py-1 rounded font-display tracking-wide transition-all border ${
                playerMoveMode
                  ? 'bg-arcane-500/20 border-arcane-500 text-arcane-300'
                  : 'border-obsidian-600 text-ash-400 hover:border-ash-500 hover:text-ash-200'
              }`}
            >
              {myToken ? (playerMoveMode ? 'Done Moving' : 'Move Token') : 'Place Token'}
            </button>
          )}

          {/* Player: size slider in move mode */}
          {!isDM && playerMoveMode && myToken && (
            <div className="flex items-center gap-1.5">
              <span className="text-ash-400 text-xs hidden sm:block">Size</span>
              <input
                type="range" min={0.02} max={0.12} step={0.005}
                value={myToken.size}
                onChange={e => handleTokenUpdate(myToken.id, { size: parseFloat(e.target.value) })}
                className="w-20 accent-arcane-500"
              />
            </div>
          )}

          {/* DM: pending placement hint */}
          {isDM && pendingTokenPlacement && (
            <div className="flex items-center gap-2">
              <span className="text-ember-400 text-xs font-display tracking-wide animate-pulse">Click map to place token</span>
              <button className="text-ash-400 hover:text-ash-300 text-xs" onClick={() => setPendingTokenData(null)}>Cancel</button>
            </div>
          )}

          {/* Initiative panel toggle — always shown if there's initiative data, not just in combat mode */}
          <button
            onClick={() => setShowInitiativePanel(v => !v)}
            className={`text-xs px-2.5 py-1 rounded font-display tracking-wide transition-all border whitespace-nowrap ${
              showInitiativePanel
                ? 'bg-ember-500/20 border-ember-500 text-ember-300'
                : session?.combatMode
                  ? 'border-ember-700 text-ember-400 hover:border-ember-500'
                  : 'border-obsidian-600 text-ash-400 hover:border-ash-500 hover:text-ash-200'
            }`}
          >
            ⚔ {session?.combatMode ? `Round ${session.round}` : 'Initiative'}
          </button>

          {isDM && (
            <span className="text-ember-400 font-display text-xs tracking-widest hidden sm:block">DUNGEON MASTER</span>
          )}
          <span className="font-mono text-xs text-ash-400 bg-obsidian-800 px-2 py-0.5 rounded">{party.code}</span>
        </div>
      </header>

      {/* Canvas area — all flex children sit side-by-side; no overflow-y-auto anywhere */}
      <main className="flex-1 flex overflow-hidden">
        {isDM && (
          <DmToolbar
            activeTool={activeTool}
            activeColor={activeColor}
            activeWidth={activeWidth}
            activePanel={activePanel}
            onToolChange={t => { setActiveTool(t); if (t !== 'token') { setSelectedTokenId(null); setPendingTokenData(null) } }}
            onColorChange={setActiveColor}
            onWidthChange={setActiveWidth}
            onPanelChange={p => { setActivePanel(p) }}
            onClearStrokes={handleClearStrokes}
          />
        )}

        {/* Canvas + all overlays — panels are absolute so canvas always fills full width */}
        <div className="flex-1 min-w-0 relative overflow-hidden">
          <MapCanvas
            activeMap={activeMap}
            strokes={strokes}
            ping={ping}
            tokens={mapTokens}
            currentUserId={currentUserId}
            isDM={isDM}
            activeTool={activeTool}
            activeColor={activeColor}
            activeWidth={activeWidth}
            activeInitiativeEntryId={activeInitiativeEntryId}
            selectedTokenId={selectedTokenId}
            playerMoveMode={playerMoveMode}
            pendingTokenPlacement={pendingTokenPlacement}
            onStrokeComplete={isDM ? handleStrokeComplete : undefined}
            onEraseStroke={isDM ? handleEraseStroke : undefined}
            onPing={isDM ? handlePing : undefined}
            onTokenMove={handleTokenMove}
            onTokenSelect={handleTokenSelect}
            onTokenPlace={isDM ? handleTokenPlace : undefined}
          />

          {/* DM side panels — absolute overlay on left so canvas width stays constant */}
          {isDM && activePanel === 'maps' && (
            <div className="absolute left-0 top-0 h-full z-20 shadow-xl">
              <DmMapsPanel
                partyId={partyId}
                maps={maps}
                activeMapId={activeMapId}
                onMapSelect={handleMapSelect}
                onMapUploaded={handleMapUploaded}
                onClose={() => setActivePanel(null)}
              />
            </div>
          )}
          {isDM && activePanel === 'tokens' && (
            <div className="absolute left-0 top-0 h-full z-20 shadow-xl">
              <DmTokensPanel
                partyId={partyId}
                tokens={mapTokens}
                dmTokenImages={dmTokenImages}
                allTokensHidden={allTokensHidden}
                activeMapId={activeMapId}
                onStartTokenPlacement={(imageUrl, label, color) => {
                  setPendingTokenData({ imageUrl, label, color })
                  setActiveTool('token')
                  setActivePanel(null)
                }}
                onDmTokenImageAdded={handleDmTokenImageAdded}
                onDmTokenImageDeleted={handleDmTokenImageDeleted}
                onToggleAllTokens={handleToggleAllTokens}
                onClose={() => setActivePanel(null)}
              />
            </div>
          )}

          {/* Initiative panel — absolute overlay on right */}
          {showInitiativePanel && session && (
            <div className="absolute right-0 top-0 h-full z-20 shadow-xl">
              <MapInitiativePanel
                session={session}
                characters={characters}
                partyId={partyId}
                isDM={isDM}
                onClose={() => setShowInitiativePanel(false)}
              />
            </div>
          )}

          {/* Token control panel overlay */}
          {selectedToken && (isDM || selectedToken.ownerId === currentUserId) && !pendingTokenPlacement && (
            <TokenControlPanel
              token={selectedToken}
              initiativeEntries={initiative}
              isDM={isDM}
              onUpdate={handleTokenUpdate}
              onDelete={handleTokenDelete}
              onClose={() => setSelectedTokenId(null)}
            />
          )}
        </div>
      </main>
    </div>
  )
}

function Loader() {
  return (
    <div className="min-h-screen bg-obsidian-950 flex items-center justify-center">
      <div className="text-center">
        <div className="w-8 h-8 border-2 border-ember-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-ash-400 font-display text-sm tracking-wider">Loading map…</p>
      </div>
    </div>
  )
}
