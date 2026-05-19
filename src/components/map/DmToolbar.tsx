import { useRef, useState } from 'react'
import type { DrawTool, MapImage } from '../../types'
import { PALETTE } from '../../types'
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage'
import { storage } from '../../lib/firebase'

interface Props {
  partyId: string
  activeTool: DrawTool
  activeColor: string
  activeWidth: number
  maps: MapImage[]
  activeMapId: string
  onToolChange: (t: DrawTool) => void
  onColorChange: (c: string) => void
  onWidthChange: (w: number) => void
  onMapSelect: (id: string) => void
  onMapUploaded: (map: MapImage) => void
  onClearStrokes: () => void
}

function genId() { return Math.random().toString(36).slice(2, 9) }

const TOOLS: { key: DrawTool; label: string; title: string }[] = [
  { key: 'pointer', label: '◎', title: 'Ping (click to ping, Space to ping center)' },
  { key: 'pen',     label: '✏', title: 'Free-hand pen' },
  { key: 'line',    label: '╱', title: 'Line' },
  { key: 'rect',    label: '▭', title: 'Rectangle' },
  { key: 'circle',  label: '○', title: 'Circle' },
  { key: 'eraser',  label: '⌫', title: 'Eraser (click a stroke to remove it)' },
]

const WIDTHS = [
  { value: 2,  label: '─' },
  { value: 5,  label: '━' },
  { value: 10, label: '▬' },
]

export default function DmToolbar({
  partyId, activeTool, activeColor, activeWidth,
  maps, activeMapId,
  onToolChange, onColorChange, onWidthChange,
  onMapSelect, onMapUploaded, onClearStrokes,
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [showMaps, setShowMaps] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    setUploadProgress(0)

    try {
      const id = genId()
      const ext = file.name.split('.').pop() ?? 'jpg'
      const storageRef = ref(storage, `maps/${partyId}/${id}.${ext}`)
      const task = uploadBytesResumable(storageRef, file)

      task.on('state_changed',
        snap => setUploadProgress(Math.round(snap.bytesTransferred / snap.totalBytes * 100)),
        err => { console.error(err); setUploading(false) },
        async () => {
          const url = await getDownloadURL(task.snapshot.ref)
          onMapUploaded({ id, name: file.name, url, uploadedAt: Date.now() })
          setUploading(false)
          setShowMaps(false)
        }
      )
    } catch (err) {
      console.error(err)
      setUploading(false)
    }
    e.target.value = ''
  }

  return (
    <div className="flex flex-col gap-1 p-2 bg-obsidian-900 border-r border-obsidian-700 w-14 items-center overflow-y-auto">

      {/* ── Draw / ping tools ── */}
      {TOOLS.map(t => (
        <ToolBtn
          key={t.key}
          active={activeTool === t.key}
          title={t.title}
          onClick={() => onToolChange(t.key)}
          highlight={activeTool === t.key && t.key === 'pointer' ? 'bg-ember-500/20 border-ember-500' : ''}
        >
          <span className={`text-sm font-mono ${t.key === 'pointer' && activeTool === 'pointer' ? 'text-ember-400' : ''}`}>
            {t.label}
          </span>
        </ToolBtn>
      ))}

      <Divider />

      {/* ── Color palette ── */}
      {PALETTE.map(({ name, color }) => (
        <button
          key={color}
          title={name}
          onClick={() => onColorChange(color)}
          className={`w-7 h-7 rounded-full border-2 transition-all flex-shrink-0 ${
            activeColor === color
              ? 'border-ash-100 scale-110'
              : 'border-obsidian-600 hover:border-ash-400'
          }`}
          style={{ backgroundColor: color }}
        />
      ))}

      <Divider />

      {/* ── Line width ── */}
      {WIDTHS.map(({ value, label }) => (
        <ToolBtn
          key={value}
          active={activeWidth === value}
          title={`Width: ${value}px`}
          onClick={() => onWidthChange(value)}
        >
          <span className="text-xs font-mono leading-none">{label}</span>
        </ToolBtn>
      ))}

      <Divider />

      {/* ── Map switcher — opens UPWARD to avoid bottom clipping ── */}
      <div className="relative w-full flex justify-center">
        <ToolBtn
          active={showMaps}
          title="Maps"
          onClick={() => setShowMaps(v => !v)}
        >
          <span className="text-sm">🗺</span>
        </ToolBtn>

        {showMaps && (
          <div className="absolute left-full bottom-0 ml-2 z-50 bg-obsidian-800 border border-obsidian-600 rounded-lg shadow-xl w-56 animate-slide-up flex flex-col"
            style={{ maxHeight: 'min(400px, calc(100vh - 80px))' }}
          >
            <div className="p-2 border-b border-obsidian-700 flex items-center justify-between flex-shrink-0">
              <p className="text-ash-400 text-xs font-display tracking-wider">Maps</p>
              <button className="text-ash-500 hover:text-ash-200 text-xs" onClick={() => setShowMaps(false)}>✕</button>
            </div>

            {/* Scrollable map list */}
            <div className="p-2 space-y-1 overflow-y-auto flex-1 min-h-0">
              {maps.length === 0 && (
                <p className="text-ash-600 text-xs text-center py-2">No maps uploaded yet</p>
              )}
              {maps.map(m => (
                <button
                  key={m.id}
                  onClick={() => { onMapSelect(m.id); setShowMaps(false) }}
                  className={`w-full text-left text-xs px-2 py-1.5 rounded transition-colors ${
                    m.id === activeMapId
                      ? 'bg-obsidian-700 text-ash-100'
                      : 'text-ash-400 hover:bg-obsidian-700 hover:text-ash-200'
                  }`}
                  title={m.name}
                >
                  {m.id === activeMapId && <span className="text-ember-400 mr-1">▶</span>}
                  <span className="truncate block">{m.name}</span>
                </button>
              ))}
            </div>

            {/* Upload — always visible at bottom */}
            <div className="p-2 border-t border-obsidian-700 flex-shrink-0">
              {uploading ? (
                <div>
                  <div className="h-1.5 rounded-full bg-obsidian-700 overflow-hidden mb-1">
                    <div className="h-full bg-ember-500 rounded-full transition-all" style={{ width: `${uploadProgress}%` }} />
                  </div>
                  <p className="text-ash-500 text-xs text-center">{uploadProgress}%</p>
                </div>
              ) : (
                <button className="btn-ghost w-full text-xs" onClick={() => fileRef.current?.click()}>
                  + Upload Map
                </button>
              )}
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
            </div>
          </div>
        )}
      </div>

      {/* ── Clear drawings ── */}
      <div className="relative w-full flex justify-center mt-auto">
        {confirmClear ? (
          <div className="absolute left-full bottom-0 ml-2 z-50 bg-obsidian-800 border border-obsidian-600 rounded-lg p-3 w-44 animate-slide-up">
            <p className="text-ash-300 text-xs mb-2">Clear all drawings?</p>
            <div className="flex gap-1">
              <button className="btn-danger flex-1 text-xs py-1" onClick={() => { onClearStrokes(); setConfirmClear(false) }}>
                Clear
              </button>
              <button className="btn-ghost flex-1 text-xs py-1" onClick={() => setConfirmClear(false)}>
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <ToolBtn active={false} title="Clear all drawings" onClick={() => setConfirmClear(true)}>
            <span className="text-xs text-ash-500">🗑</span>
          </ToolBtn>
        )}
      </div>
    </div>
  )
}

function ToolBtn({ active, title, onClick, children, highlight }: {
  active: boolean; title: string; onClick: () => void; children: React.ReactNode; highlight?: string
}) {
  return (
    <button
      title={title}
      onClick={onClick}
      className={`w-9 h-9 rounded flex items-center justify-center transition-all flex-shrink-0 ${
        active
          ? highlight || 'bg-obsidian-700 border border-obsidian-500'
          : 'hover:bg-obsidian-700/60 border border-transparent'
      }`}
    >
      {children}
    </button>
  )
}

function Divider() {
  return <div className="w-7 border-t border-obsidian-700 my-0.5 flex-shrink-0" />
}
