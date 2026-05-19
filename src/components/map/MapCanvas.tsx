import { useRef, useEffect, useCallback, useState } from 'react'
import type { MapStroke, MapPing, MapImage, DrawTool, StrokePoint } from '../../types'

interface Props {
  activeMap: MapImage | null
  strokes: MapStroke[]
  ping: MapPing | null
  isDM?: boolean
  activeTool?: DrawTool
  activeColor?: string
  activeWidth?: number
  onStrokeComplete?: (stroke: MapStroke) => void
  onEraseStroke?: (id: string) => void
  onPing?: (x: number, y: number) => void
}

function genId() { return Math.random().toString(36).slice(2, 9) }

// Ping animation state — purely local, drives canvas animation
interface LivePing { x: number; y: number; startedAt: number; id: string }

export default function MapCanvas({
  activeMap, strokes, ping,
  isDM = false, activeTool = 'pen',
  activeColor = '#f1f0ee', activeWidth = 3,
  onStrokeComplete, onEraseStroke, onPing,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement | null>(null)
  const imgLoadedRef = useRef(false)
  const [canvasSize, setCanvasSize] = useState({ w: 800, h: 600 })

  // Drawing state
  const drawingRef = useRef(false)
  const currentStrokeRef = useRef<StrokePoint[]>([])
  const startPointRef = useRef<StrokePoint | null>(null)

  // Ping animation — driven by requestAnimationFrame
  const livePingRef = useRef<LivePing | null>(null)
  const rafRef = useRef<number | null>(null)
  const PING_DURATION = 2200 // ms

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

  // ── Load image ───────────────────────────────────────────────────────────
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

  // ── Incoming ping from Firestore ─────────────────────────────────────────
  useEffect(() => {
    if (!ping) return
    // Only animate if ping is recent (within PING_DURATION)
    if (Date.now() - ping.sentAt > PING_DURATION) return
    livePingRef.current = { x: ping.x, y: ping.y, startedAt: ping.sentAt, id: ping.id }
    startPingAnimation()
  }, [ping?.id])

  function startPingAnimation() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    function frame() {
      redraw()
      const lp = livePingRef.current
      if (lp && Date.now() - lp.startedAt < PING_DURATION) {
        rafRef.current = requestAnimationFrame(frame)
      } else {
        livePingRef.current = null
        rafRef.current = null
        redraw()
      }
    }
    rafRef.current = requestAnimationFrame(frame)
  }

  useEffect(() => () => { if (rafRef.current) cancelAnimationFrame(rafRef.current) }, [])

  // ── Main redraw ──────────────────────────────────────────────────────────
  const redraw = useCallback((livePoints?: StrokePoint[]) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const { w, h } = { w: canvas.width, h: canvas.height }

    ctx.clearRect(0, 0, w, h)

    // Background image or placeholder grid
    if (imgRef.current && imgLoadedRef.current) {
      const img = imgRef.current
      const scale = Math.min(w / img.naturalWidth, h / img.naturalHeight)
      const dw = img.naturalWidth * scale
      const dh = img.naturalHeight * scale
      const dx = (w - dw) / 2
      const dy = (h - dh) / 2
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
    if (livePoints && livePoints.length > 0 && activeTool !== 'eraser') {
      drawStroke(ctx, {
        id: '__live__', tool: activeTool as MapStroke['tool'],
        points: livePoints, color: activeColor, width: activeWidth,
      }, w, h)
    }

    // Ping animation
    const lp = livePingRef.current
    if (lp) {
      const elapsed = Date.now() - lp.startedAt
      const progress = Math.min(1, elapsed / PING_DURATION)
      drawPing(ctx, lp.x * w, lp.y * h, progress)
    }
  }, [strokes, activeTool, activeColor, activeWidth])

  useEffect(() => { redraw() }, [redraw, canvasSize])

  // ── Ping renderer ────────────────────────────────────────────────────────
  function drawPing(ctx: CanvasRenderingContext2D, px: number, py: number, progress: number) {
    ctx.save()

    // Three expanding rings with staggered timing
    const rings = [
      { delay: 0.0, maxR: 30 },
      { delay: 0.2, maxR: 45 },
      { delay: 0.4, maxR: 60 },
    ]

    rings.forEach(({ delay, maxR }) => {
      const p = Math.max(0, Math.min(1, (progress - delay) / (1 - delay)))
      if (p <= 0) return
      const r = p * maxR
      const alpha = (1 - p) * 0.8

      ctx.beginPath()
      ctx.arc(px, py, r, 0, Math.PI * 2)
      ctx.strokeStyle = `rgba(249, 115, 22, ${alpha})`
      ctx.lineWidth = 2.5
      ctx.stroke()
    })

    // Solid center dot that fades out in the last 30%
    const dotAlpha = progress < 0.7 ? 1 : 1 - (progress - 0.7) / 0.3
    ctx.beginPath()
    ctx.arc(px, py, 6, 0, Math.PI * 2)
    ctx.fillStyle = `rgba(249, 115, 22, ${dotAlpha})`
    ctx.fill()
    ctx.beginPath()
    ctx.arc(px, py, 6, 0, Math.PI * 2)
    ctx.strokeStyle = `rgba(255,255,255,${dotAlpha * 0.6})`
    ctx.lineWidth = 1.5
    ctx.stroke()

    ctx.restore()
  }

  // ── Pointer / input helpers ───────────────────────────────────────────────
  function getPos(e: React.MouseEvent | React.TouchEvent): StrokePoint {
    const canvas = canvasRef.current!
    const rect = canvas.getBoundingClientRect()
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY
    return {
      x: (clientX - rect.left) / rect.width,
      y: (clientY - rect.top) / rect.height,
    }
  }

  function handleDown(e: React.MouseEvent | React.TouchEvent) {
    if (!isDM) return
    e.preventDefault()
    const pos = getPos(e)

    if (activeTool === 'pointer') {
      onPing?.(pos.x, pos.y)
      return
    }

    if (activeTool === 'eraser') {
      const canvas = canvasRef.current!
      const px = pos.x * canvas.width
      const py = pos.y * canvas.height
      const hit = strokes.find(s =>
        s.points.some(pt => {
          const dx = pt.x * canvas.width - px
          const dy = pt.y * canvas.height - py
          return Math.sqrt(dx * dx + dy * dy) < 20
        })
      )
      if (hit) onEraseStroke?.(hit.id)
      return
    }

    drawingRef.current = true
    startPointRef.current = pos
    currentStrokeRef.current = [pos]
  }

  function handleMove(e: React.MouseEvent | React.TouchEvent) {
    if (!isDM || !drawingRef.current) return
    e.preventDefault()
    const pos = getPos(e)

    if (activeTool === 'pen') {
      currentStrokeRef.current.push(pos)
      redraw(currentStrokeRef.current)
    } else {
      redraw([startPointRef.current!, pos])
    }
  }

  function handleUp(e: React.MouseEvent | React.TouchEvent) {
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

  // Keyboard shortcut: Space to ping at canvas center (useful on touch devices)
  useEffect(() => {
    if (!isDM) return
    function handleKey(e: KeyboardEvent) {
      if (e.code === 'Space' && activeTool === 'pointer') {
        e.preventDefault()
        onPing?.(0.5, 0.5)
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [isDM, activeTool, onPing])

  const cursor =
    activeTool === 'pointer' ? 'cursor-crosshair' :
    activeTool === 'eraser'  ? 'cursor-cell' :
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
        onMouseLeave={() => { if (drawingRef.current) handleUp({ clientX: 0, clientY: 0 } as any) }}
        onTouchStart={handleDown}
        onTouchMove={handleMove}
        onTouchEnd={handleUp}
      />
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
    const dx = (end.x - start.x) * w
    const dy = (end.y - start.y) * h
    ctx.beginPath(); ctx.arc(sx, sy, Math.sqrt(dx * dx + dy * dy), 0, Math.PI * 2); ctx.stroke()
  }

  ctx.restore()
}
