import { useRef, useEffect, useCallback, useState } from 'react'
import type { MapStroke, MapPing, MapImage, DrawTool, StrokePoint, MapToken } from '../../types'

interface Props {
  activeMap: MapImage | null
  strokes: MapStroke[]
  ping: MapPing | null
  tokens?: MapToken[]
  currentUserId?: string
  isDM?: boolean
  activeTool?: DrawTool
  activeColor?: string
  activeWidth?: number
  activeInitiativeEntryId?: string | null
  selectedTokenId?: string | null
  playerMoveMode?: boolean
  pendingTokenPlacement?: boolean
  onStrokeComplete?: (stroke: MapStroke) => void
  onEraseStroke?: (id: string) => void
  onPing?: (x: number, y: number) => void
  onTokenMove?: (tokenId: string, x: number, y: number) => void
  onTokenSelect?: (token: MapToken | null) => void
  onTokenPlace?: (x: number, y: number) => void
}

function genId() { return Math.random().toString(36).slice(2, 9) }

interface LivePing { x: number; y: number; startedAt: number; id: string }
interface PanStart { mouseX: number; mouseY: number; tx: number; ty: number }

export default function MapCanvas({
  activeMap, strokes, ping,
  tokens = [], currentUserId, isDM = false,
  activeTool = 'hand', activeColor = '#f1f0ee', activeWidth = 2,
  activeInitiativeEntryId = null, selectedTokenId = null,
  playerMoveMode = false, pendingTokenPlacement = false,
  onStrokeComplete, onEraseStroke, onPing,
  onTokenMove, onTokenSelect, onTokenPlace,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement | null>(null)
  const imgLoadedRef = useRef(false)
  const [canvasSize, setCanvasSize] = useState({ w: 800, h: 600 })

  // View transform — local only, not synced to Firestore
  const viewRef = useRef({ scale: 1, tx: 0, ty: 0 })

  // Drawing state
  const drawingRef = useRef(false)
  const currentStrokeRef = useRef<StrokePoint[]>([])
  const startPointRef = useRef<StrokePoint | null>(null)

  // Pan state
  const panStartRef = useRef<PanStart | null>(null)
  const [isPanning, setIsPanning] = useState(false)

  // Token drag state
  const draggingTokenRef = useRef<{ tokenId: string; currentX: number; currentY: number } | null>(null)

  // Token image cache
  const tokenImageCacheRef = useRef<Map<string, HTMLImageElement | 'loading' | 'error'>>(new Map())

  // Ping animation
  const livePingRef = useRef<LivePing | null>(null)
  const rafRef = useRef<number | null>(null)
  const PING_DURATION = 2200

  // Token pulse animation (active initiative turn)
  const tokenPulseRafRef = useRef<number | null>(null)
  const tokenPulseProgressRef = useRef(0)

  // ── Resize observer ──────────────────────────────────────────────────────
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const ro = new ResizeObserver(entries => {
      const { width, height } = entries[0].contentRect
      setCanvasSize({ w: Math.floor(width), h: Math.floor(height) })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // ── Load map image ───────────────────────────────────────────────────────
  useEffect(() => {
    imgLoadedRef.current = false
    imgRef.current = null
    if (!activeMap) return
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      imgRef.current = img
      imgLoadedRef.current = true
      redraw()
    }
    img.src = activeMap.url
  }, [activeMap?.url])

  // ── Token image cache loader ─────────────────────────────────────────────
  useEffect(() => {
    tokens.forEach(token => {
      if (!token.imageUrl) return
      if (tokenImageCacheRef.current.has(token.imageUrl)) return
      tokenImageCacheRef.current.set(token.imageUrl, 'loading')
      const img = new Image()
      img.crossOrigin = 'anonymous'
      img.onload = () => { tokenImageCacheRef.current.set(token.imageUrl!, img); redrawRef.current() }
      img.onerror = () => { tokenImageCacheRef.current.set(token.imageUrl!, 'error') }
      img.src = token.imageUrl
    })
  }, [tokens])

  // ── Ping animation ───────────────────────────────────────────────────────
  useEffect(() => {
    if (!ping) return
    if (Date.now() - ping.sentAt > PING_DURATION) return
    livePingRef.current = { x: ping.x, y: ping.y, startedAt: ping.sentAt, id: ping.id }
    startPingAnimation()
  }, [ping?.id])

  function startPingAnimation() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    function frame() {
      redrawRef.current()
      const lp = livePingRef.current
      if (lp && Date.now() - lp.startedAt < PING_DURATION) {
        rafRef.current = requestAnimationFrame(frame)
      } else {
        livePingRef.current = null
        rafRef.current = null
        redrawRef.current()
      }
    }
    rafRef.current = requestAnimationFrame(frame)
  }

  useEffect(() => () => { if (rafRef.current) cancelAnimationFrame(rafRef.current) }, [])

  // ── Token pulse animation (active turn) ──────────────────────────────────
  const hasActiveTurnToken = tokens.some(
    t => activeInitiativeEntryId && t.initiativeEntryId === activeInitiativeEntryId
  )

  useEffect(() => {
    if (!hasActiveTurnToken) {
      if (tokenPulseRafRef.current) { cancelAnimationFrame(tokenPulseRafRef.current); tokenPulseRafRef.current = null }
      tokenPulseProgressRef.current = 0
      redrawRef.current()
      return
    }
    const startTime = Date.now()
    const CYCLE = 1200
    function frame() {
      tokenPulseProgressRef.current = ((Date.now() - startTime) % CYCLE) / CYCLE
      redrawRef.current()
      tokenPulseRafRef.current = requestAnimationFrame(frame)
    }
    tokenPulseRafRef.current = requestAnimationFrame(frame)
    return () => { if (tokenPulseRafRef.current) cancelAnimationFrame(tokenPulseRafRef.current) }
  }, [hasActiveTurnToken, activeInitiativeEntryId])

  // ── Main redraw ──────────────────────────────────────────────────────────
  // redrawRef keeps RAF loops and async callbacks (img.onload) always calling
  // the latest redraw, which closes over the latest tokens/strokes/etc.
  // Without this, the token pulse loop (which runs every ~16ms in combat mode)
  // would redraw with stale tokens/strokes, visually reverting DM changes.
  const redrawRef = useRef<(livePoints?: StrokePoint[]) => void>(() => {})

  const redraw = useCallback((livePoints?: StrokePoint[]) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const w = canvas.width, h = canvas.height
    const { scale, tx, ty } = viewRef.current

    // Fill screen background (outside content area when zoomed out)
    ctx.fillStyle = '#0a0a0f'
    ctx.fillRect(0, 0, w, h)

    ctx.save()
    ctx.setTransform(scale, 0, 0, scale, tx, ty)

    // Background image or placeholder grid
    if (imgRef.current && imgLoadedRef.current) {
      const img = imgRef.current
      const imgScale = Math.min(w / img.naturalWidth, h / img.naturalHeight)
      const dw = img.naturalWidth * imgScale, dh = img.naturalHeight * imgScale
      const dx = (w - dw) / 2, dy = (h - dh) / 2
      ctx.drawImage(img, dx, dy, dw, dh)
    } else {
      ctx.fillStyle = '#0f0f1a'
      ctx.fillRect(0, 0, w, h)
      ctx.strokeStyle = '#1e1e35'
      ctx.lineWidth = 1
      for (let x = 0; x < w; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke() }
      for (let y = 0; y < h; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke() }
    }

    // Committed strokes
    strokes.forEach(s => drawStroke(ctx, s, w, h))

    // Live in-progress stroke preview
    if (livePoints && livePoints.length > 0 && activeTool !== 'eraser' && activeTool !== 'token') {
      drawStroke(ctx, {
        id: '__live__', tool: activeTool as MapStroke['tool'],
        points: livePoints, color: activeColor, width: activeWidth,
      }, w, h)
    }

    // Tokens
    tokens.forEach(token => {
      let tx2 = token.x, ty2 = token.y
      if (draggingTokenRef.current?.tokenId === token.id) {
        tx2 = draggingTokenRef.current.currentX
        ty2 = draggingTokenRef.current.currentY
      }
      const isActiveTurn = !!(activeInitiativeEntryId && token.initiativeEntryId === activeInitiativeEntryId)
      const isSelected = selectedTokenId === token.id
      drawToken(ctx, { ...token, x: tx2, y: ty2 }, w, h, isActiveTurn, isSelected, isDM, tokenImageCacheRef.current, tokenPulseProgressRef.current)
    })

    // Ping animation
    const lp = livePingRef.current
    if (lp) {
      const elapsed = Date.now() - lp.startedAt
      drawPing(ctx, lp.x * w, lp.y * h, Math.min(1, elapsed / PING_DURATION))
    }

    ctx.restore()
  }, [strokes, activeTool, activeColor, activeWidth, tokens, selectedTokenId, isDM, activeInitiativeEntryId])

  useEffect(() => { redrawRef.current = redraw }, [redraw])
  useEffect(() => { redraw() }, [redraw, canvasSize])

  // ── Wheel zoom ───────────────────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const handler = (e: WheelEvent) => {
      e.preventDefault()
      const rect = canvas.getBoundingClientRect()
      const cx = e.clientX - rect.left
      const cy = e.clientY - rect.top
      const { scale, tx, ty } = viewRef.current
      const factor = e.deltaY < 0 ? 1.1 : 0.9
      const newScale = Math.max(0.25, Math.min(8, scale * factor))
      viewRef.current = {
        scale: newScale,
        tx: cx - (cx - tx) * newScale / scale,
        ty: cy - (cy - ty) * newScale / scale,
      }
      redraw()
    }
    canvas.addEventListener('wheel', handler, { passive: false })
    return () => canvas.removeEventListener('wheel', handler)
  }, [redraw])

  // ── Pointer / input helpers ───────────────────────────────────────────────
  function getClientXY(e: React.MouseEvent | React.TouchEvent): { clientX: number; clientY: number } {
    if ('touches' in e) {
      const t = e.touches[0] ?? e.changedTouches[0]
      return { clientX: t.clientX, clientY: t.clientY }
    }
    return { clientX: e.clientX, clientY: e.clientY }
  }

  // Returns 0-1 normalized coords in content space (accounting for view transform)
  function getPos(e: React.MouseEvent | React.TouchEvent): StrokePoint {
    const canvas = canvasRef.current!
    const rect = canvas.getBoundingClientRect()
    const { clientX, clientY } = getClientXY(e)
    const { scale, tx, ty } = viewRef.current
    return {
      x: ((clientX - rect.left) - tx) / (scale * canvas.width),
      y: ((clientY - rect.top) - ty) / (scale * canvas.height),
    }
  }

  function startPan(e: React.MouseEvent | React.TouchEvent) {
    const canvas = canvasRef.current!
    const rect = canvas.getBoundingClientRect()
    const { clientX, clientY } = getClientXY(e)
    panStartRef.current = {
      mouseX: clientX - rect.left,
      mouseY: clientY - rect.top,
      tx: viewRef.current.tx,
      ty: viewRef.current.ty,
    }
    setIsPanning(true)
  }

  function findTokenAt(normX: number, normY: number): MapToken | null {
    const canvas = canvasRef.current!
    const w = canvas.width, h = canvas.height
    for (let i = tokens.length - 1; i >= 0; i--) {
      const t = tokens[i]
      if (t.hidden && !isDM) continue
      const r = t.size * Math.min(w, h)
      const dx = (normX - t.x) * w
      const dy = (normY - t.y) * h
      if (Math.sqrt(dx * dx + dy * dy) < r) return t
    }
    return null
  }

  function handleDown(e: React.MouseEvent | React.TouchEvent) {
    e.preventDefault()
    const pos = getPos(e)

    // ── Players: token move mode takes priority over pan ──
    if (!isDM) {
      if (playerMoveMode) {
        const hit = findTokenAt(pos.x, pos.y)
        if (hit && hit.ownerId === currentUserId) {
          draggingTokenRef.current = { tokenId: hit.id, currentX: hit.x, currentY: hit.y }
          onTokenSelect?.(hit)
          return
        }
      }
      // All other player interaction is pan
      startPan(e)
      return
    }

    // ── DM-only from here ──

    // ── Pending token placement ──
    if (pendingTokenPlacement) {
      onTokenPlace?.(pos.x, pos.y)
      return
    }

    // ── Hand tool: check token hit first so DM can select/move tokens, pan on miss ──
    if (activeTool === 'hand') {
      const hit = findTokenAt(pos.x, pos.y)
      if (hit) {
        draggingTokenRef.current = { tokenId: hit.id, currentX: hit.x, currentY: hit.y }
        onTokenSelect?.(hit)
        return
      }
      onTokenSelect?.(null)
      startPan(e)
      return
    }

    // ── Token tool ──
    if (activeTool === 'token') {
      const hit = findTokenAt(pos.x, pos.y)
      if (hit) {
        draggingTokenRef.current = { tokenId: hit.id, currentX: hit.x, currentY: hit.y }
        onTokenSelect?.(hit)
      } else {
        onTokenSelect?.(null)
      }
      return
    }

    // ── Pointer (ping) ──
    if (activeTool === 'pointer') { onPing?.(pos.x, pos.y); return }

    // ── Eraser ──
    if (activeTool === 'eraser') {
      const canvas = canvasRef.current!
      const w = canvas.width, h = canvas.height
      const px = pos.x * w, py = pos.y * h
      const hit = strokes.find(s =>
        s.points.some(pt => {
          const dx = pt.x * w - px
          const dy = pt.y * h - py
          return Math.sqrt(dx * dx + dy * dy) < 20
        })
      )
      if (hit) onEraseStroke?.(hit.id)
      return
    }

    // ── Drawing tools (pen / line / rect / circle) ──
    drawingRef.current = true
    startPointRef.current = pos
    currentStrokeRef.current = [pos]
  }

  function handleMove(e: React.MouseEvent | React.TouchEvent) {
    e.preventDefault()

    // Pan
    if (panStartRef.current) {
      const canvas = canvasRef.current!
      const rect = canvas.getBoundingClientRect()
      const { clientX, clientY } = getClientXY(e)
      viewRef.current.tx = panStartRef.current.tx + (clientX - rect.left - panStartRef.current.mouseX)
      viewRef.current.ty = panStartRef.current.ty + (clientY - rect.top - panStartRef.current.mouseY)
      redraw()
      return
    }

    // Token drag
    if (draggingTokenRef.current) {
      const pos = getPos(e)
      const clamped = { x: Math.max(0, Math.min(1, pos.x)), y: Math.max(0, Math.min(1, pos.y)) }
      draggingTokenRef.current.currentX = clamped.x
      draggingTokenRef.current.currentY = clamped.y
      redraw()
      return
    }

    if (!isDM || !drawingRef.current) return
    const pos = getPos(e)
    if (activeTool === 'pen') {
      currentStrokeRef.current.push(pos)
      redraw(currentStrokeRef.current)
    } else {
      redraw([startPointRef.current!, pos])
    }
  }

  function handleUp(e: React.MouseEvent | React.TouchEvent) {
    // Pan end
    if (panStartRef.current) {
      panStartRef.current = null
      setIsPanning(false)
      return
    }

    // Token drag end
    if (draggingTokenRef.current) {
      const { tokenId, currentX, currentY } = draggingTokenRef.current
      draggingTokenRef.current = null
      onTokenMove?.(tokenId, currentX, currentY)
      redraw()
      return
    }

    if (!isDM || !drawingRef.current) return
    drawingRef.current = false
    const pos = getPos(e)

    if (activeTool === 'pen') {
      currentStrokeRef.current.push(pos)
    } else {
      currentStrokeRef.current = [startPointRef.current!, pos]
    }

    if (currentStrokeRef.current.length < 2) { currentStrokeRef.current = []; return }

    onStrokeComplete?.({
      id: genId(), tool: activeTool as MapStroke['tool'],
      points: [...currentStrokeRef.current],
      color: activeColor, width: activeWidth,
    })
    currentStrokeRef.current = []
    startPointRef.current = null
  }

  function handleDoubleClick() {
    viewRef.current = { scale: 1, tx: 0, ty: 0 }
    redraw()
  }


  const cursor =
    isPanning ? 'cursor-grabbing' :
    pendingTokenPlacement ? 'cursor-crosshair' :
    activeTool === 'hand' ? 'cursor-grab' :
    activeTool === 'token' ? 'cursor-pointer' :
    playerMoveMode ? (draggingTokenRef.current ? 'cursor-grabbing' : 'cursor-grab') :
    !isDM ? 'cursor-grab' :
    activeTool === 'pointer' ? 'cursor-crosshair' :
    activeTool === 'eraser' ? 'cursor-cell' :
    'cursor-crosshair'

  return (
    <div ref={containerRef} className="relative w-full h-full bg-obsidian-950 overflow-hidden">
      <canvas
        ref={canvasRef}
        width={canvasSize.w}
        height={canvasSize.h}
        className={`block w-full h-full ${cursor}`}
        onMouseDown={handleDown}
        onMouseMove={handleMove}
        onMouseUp={handleUp}
        onDoubleClick={handleDoubleClick}
        onMouseLeave={() => {
          if (panStartRef.current) {
            panStartRef.current = null
            setIsPanning(false)
            return
          }
          if (draggingTokenRef.current) {
            const { tokenId, currentX, currentY } = draggingTokenRef.current
            draggingTokenRef.current = null
            onTokenMove?.(tokenId, currentX, currentY)
            redraw()
          } else if (drawingRef.current) {
            handleUp({ clientX: 0, clientY: 0 } as any)
          }
        }}
        onTouchStart={handleDown}
        onTouchMove={handleMove}
        onTouchEnd={handleUp}
      />
      {pendingTokenPlacement && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 bg-obsidian-800/90 border border-ember-500/50 rounded-lg px-3 py-1.5 pointer-events-none">
          <p className="text-ember-400 text-xs font-display tracking-wider">Click to place token</p>
        </div>
      )}
      {!activeMap && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="text-center">
            <p className="font-display text-ash-600 text-sm tracking-wider">No map loaded</p>
            {isDM && <p className="text-ash-700 text-xs mt-1">Upload a map using the toolbar</p>}
          </div>
        </div>
      )}
    </div>
  )
}

// ── Canvas drawing helpers ────────────────────────────────────────────────────

function drawToken(
  ctx: CanvasRenderingContext2D,
  token: MapToken,
  w: number, h: number,
  isActiveTurn: boolean,
  isSelected: boolean,
  isDM: boolean,
  imageCache: Map<string, HTMLImageElement | 'loading' | 'error'>,
  pulseProgress: number,
) {
  if (token.hidden && !isDM) return

  const px = token.x * w
  const py = token.y * h
  const r = token.size * Math.min(w, h)

  ctx.save()
  if (token.hidden) ctx.globalAlpha = 0.32

  // Pulsing ring for active initiative turn
  if (isActiveTurn) {
    const pulse = 0.5 + 0.5 * Math.sin(pulseProgress * Math.PI * 2)
    ctx.beginPath()
    ctx.arc(px, py, r + 3 + pulse * 7, 0, Math.PI * 2)
    ctx.strokeStyle = `rgba(249,115,22,${0.5 + 0.45 * pulse})`
    ctx.lineWidth = 2.5
    ctx.stroke()
  }

  // Selection ring (dashed white)
  if (isSelected) {
    ctx.save()
    ctx.beginPath()
    ctx.arc(px, py, r + 4, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(241,240,238,0.85)'
    ctx.lineWidth = 2
    ctx.setLineDash([5, 4])
    ctx.stroke()
    ctx.setLineDash([])
    ctx.restore()
  }

  // Clip to circle
  ctx.save()
  ctx.beginPath()
  ctx.arc(px, py, r, 0, Math.PI * 2)
  ctx.clip()

  const cached = token.imageUrl ? imageCache.get(token.imageUrl) : null
  if (cached instanceof HTMLImageElement) {
    ctx.drawImage(cached, px - r, py - r, r * 2, r * 2)
  } else {
    ctx.fillStyle = token.defaultColor
    ctx.fillRect(px - r, py - r, r * 2, r * 2)
    const fs = Math.max(10, r * 0.9)
    ctx.font = `bold ${fs}px sans-serif`
    ctx.fillStyle = 'rgba(255,255,255,0.9)'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText((token.label[0] ?? '?').toUpperCase(), px, py)
  }

  ctx.restore() // remove clip

  // Token border
  ctx.beginPath()
  ctx.arc(px, py, r, 0, Math.PI * 2)
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  // Label below token
  const lx = px, ly = py + r + 5
  const fs = Math.max(9, Math.min(12, r * 0.5))
  ctx.font = `${fs}px sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  const tw = ctx.measureText(token.label).width
  ctx.fillStyle = 'rgba(0,0,0,0.65)'
  ctx.fillRect(lx - tw / 2 - 3, ly - 1, tw + 6, fs + 4)
  ctx.fillStyle = '#f1f0ee'
  ctx.fillText(token.label, lx, ly)

  ctx.restore() // remove globalAlpha
}

function drawStroke(ctx: CanvasRenderingContext2D, stroke: MapStroke, w: number, h: number) {
  if (stroke.points.length < 2) return
  ctx.save()
  ctx.strokeStyle = stroke.color
  ctx.lineWidth = stroke.width
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  const [start, ...rest] = stroke.points
  const sx = start.x * w, sy = start.y * h

  if (stroke.tool === 'pen') {
    ctx.beginPath()
    ctx.moveTo(sx, sy)
    rest.forEach(pt => ctx.lineTo(pt.x * w, pt.y * h))
    ctx.stroke()
  } else if (stroke.tool === 'line') {
    const end = stroke.points[stroke.points.length - 1]
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(end.x * w, end.y * h); ctx.stroke()
  } else if (stroke.tool === 'rect') {
    const end = stroke.points[stroke.points.length - 1]
    ctx.strokeRect(sx, sy, (end.x - start.x) * w, (end.y - start.y) * h)
  } else if (stroke.tool === 'circle') {
    const end = stroke.points[stroke.points.length - 1]
    const dx = (end.x - start.x) * w, dy = (end.y - start.y) * h
    ctx.beginPath(); ctx.arc(sx, sy, Math.sqrt(dx * dx + dy * dy), 0, Math.PI * 2); ctx.stroke()
  }

  ctx.restore()
}

function drawPing(ctx: CanvasRenderingContext2D, px: number, py: number, progress: number) {
  ctx.save()
  const rings = [{ delay: 0.0, maxR: 30 }, { delay: 0.2, maxR: 45 }, { delay: 0.4, maxR: 60 }]
  rings.forEach(({ delay, maxR }) => {
    const p = Math.max(0, Math.min(1, (progress - delay) / (1 - delay)))
    if (p <= 0) return
    ctx.beginPath()
    ctx.arc(px, py, p * maxR, 0, Math.PI * 2)
    ctx.strokeStyle = `rgba(249,115,22,${(1 - p) * 0.8})`
    ctx.lineWidth = 2.5
    ctx.stroke()
  })
  const dotAlpha = progress < 0.7 ? 1 : 1 - (progress - 0.7) / 0.3
  ctx.beginPath(); ctx.arc(px, py, 6, 0, Math.PI * 2)
  ctx.fillStyle = `rgba(249,115,22,${dotAlpha})`; ctx.fill()
  ctx.beginPath(); ctx.arc(px, py, 6, 0, Math.PI * 2)
  ctx.strokeStyle = `rgba(255,255,255,${dotAlpha * 0.6})`; ctx.lineWidth = 1.5; ctx.stroke()
  ctx.restore()
}
