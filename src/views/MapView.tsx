import { useState, useEffect, useCallback, useRef } from 'react'
import { useParams } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { PartyProvider, useParty } from '../hooks/useParty'
import { getPartyByCode, updateSession } from '../lib/db'
import type { Party, DrawTool, MapImage, MapStroke } from '../types'
import MapCanvas from '../components/map/MapCanvas'
import DmToolbar from '../components/map/DmToolbar'

function genId() { return Math.random().toString(36).slice(2, 9) }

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
      <p className="text-ash-500">Party not found.</p>
    </div>
  )

  return (
    <PartyProvider partyId={party.id}>
      <MapRoom party={party} isDM={isDM} />
    </PartyProvider>
  )
}

function MapRoom({ party, isDM }: { party: Party; isDM: boolean }) {
  const { session, partyId } = useParty()

  const [activeTool, setActiveTool] = useState<DrawTool>('pen')
  const [activeColor, setActiveColor] = useState('#f1f0ee')
  const [activeWidth, setActiveWidth] = useState<number>(3)

  const maps: MapImage[] = session?.maps ?? []
  const activeMapId: string = session?.activeMapId ?? ''
  const strokes: MapStroke[] = session?.strokes ?? []
  const ping = session?.ping ?? null
  const activeMap = maps.find(m => m.id === activeMapId) ?? null

  const handleStrokeComplete = useCallback(async (stroke: MapStroke) => {
    await updateSession(partyId, { strokes: [...strokes, stroke] })
  }, [strokes, partyId])

  const handleEraseStroke = useCallback(async (id: string) => {
    await updateSession(partyId, { strokes: strokes.filter(s => s.id !== id) })
  }, [strokes, partyId])

  // Ping: single Firestore write with a unique id, auto-clears after animation
  const pingClearTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const handlePing = useCallback(async (x: number, y: number) => {
    const newPing = { x, y, id: genId(), sentAt: Date.now() }
    await updateSession(partyId, { ping: newPing })
    // Clear from Firestore after animation completes so it doesn't re-trigger on reconnect
    if (pingClearTimer.current) clearTimeout(pingClearTimer.current)
    pingClearTimer.current = setTimeout(() => {
      updateSession(partyId, { ping: null })
    }, 2500)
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

  return (
    <div className="h-screen bg-obsidian-950 flex flex-col overflow-hidden">
      {/* Top bar */}
      <div className="flex-shrink-0 bg-obsidian-900/95 backdrop-blur border-b border-obsidian-700 px-4 py-2 flex items-center justify-between">
        {(() => {
          const role = localStorage.getItem(`role_${party.code}`)
          const uid = localStorage.getItem(`uid_${party.code}`)
          const backLink = role === 'dm'
            ? { href: `/party/${party.code}/dm`, label: '← DM View' }
            : uid
              ? { href: `/party/${party.code}/player/${uid}`, label: '← My Character' }
              : null
          return (
            <div className="flex items-center gap-3">
              {backLink && (
                <>
                  <a href={backLink.href} className="text-ash-500 hover:text-ash-300 text-sm transition-colors font-display tracking-wide">
                    {backLink.label}
                  </a>
                  <span className="text-obsidian-600">|</span>
                </>
              )}
              <a href={`/party/${party.code}/general`} className="text-ash-500 hover:text-ash-300 text-sm transition-colors font-display tracking-wide">
                General View
              </a>
              <span className="text-obsidian-600">|</span>
              <h1 className="font-display text-sm text-ash-200">{party.name} — Map</h1>
              {activeMap && (
                <span className="text-ash-600 text-xs truncate max-w-32 hidden sm:block">{activeMap.name}</span>
              )}
            </div>
          )
        })()}
        <div className="flex items-center gap-3">
          {isDM && (
            <>
              <span className="text-ash-600 text-xs hidden sm:block">
                {activeTool === 'pointer' ? 'Ping tool: click map or press Space' : ''}
              </span>
              <span className="text-ember-400 font-display text-xs tracking-widest">DUNGEON MASTER</span>
            </>
          )}
          <span className="font-mono text-xs text-ash-600 bg-obsidian-800 px-2 py-0.5 rounded">{party.code}</span>
        </div>
      </div>

      {/* Canvas area */}
      <div className="flex-1 flex overflow-hidden">
        {isDM && (
          <DmToolbar
            partyId={partyId}
            activeTool={activeTool}
            activeColor={activeColor}
            activeWidth={activeWidth}
            maps={maps}
            activeMapId={activeMapId}
            onToolChange={setActiveTool}
            onColorChange={setActiveColor}
            onWidthChange={setActiveWidth}
            onMapSelect={handleMapSelect}
            onMapUploaded={handleMapUploaded}
            onClearStrokes={handleClearStrokes}
          />
        )}
        <div className="flex-1 min-w-0">
          <MapCanvas
            activeMap={activeMap}
            strokes={strokes}
            ping={ping}
            isDM={isDM}
            activeTool={activeTool}
            activeColor={activeColor}
            activeWidth={activeWidth}
            onStrokeComplete={isDM ? handleStrokeComplete : undefined}
            onEraseStroke={isDM ? handleEraseStroke : undefined}
            onPing={isDM ? handlePing : undefined}
          />
        </div>
      </div>
    </div>
  )
}

function Loader() {
  return (
    <div className="min-h-screen bg-obsidian-950 flex items-center justify-center">
      <div className="text-center">
        <div className="w-8 h-8 border-2 border-ember-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-ash-500 font-display text-sm tracking-wider">Loading map…</p>
      </div>
    </div>
  )
}
