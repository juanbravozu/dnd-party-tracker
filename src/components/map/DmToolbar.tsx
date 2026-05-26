import type { DrawTool } from '../../types'
import { PALETTE } from '../../types'

export type DmPanel = 'maps' | 'tokens' | null

interface Props {
  activeTool: DrawTool
  activeColor: string
  activeWidth: number
  activePanel: DmPanel
  onToolChange: (t: DrawTool) => void
  onColorChange: (c: string) => void
  onWidthChange: (w: number) => void
  onPanelChange: (p: DmPanel) => void
  onClearStrokes: () => void
}

const DRAW_TOOLS: { key: DrawTool; label: string; title: string }[] = [
  { key: 'hand',    label: '✋', title: 'Pan [H] — drag to navigate; hold Space to pan temporarily' },
  { key: 'pointer', label: '◎', title: 'Ping [P] — click to send a ping to all players' },
  { key: 'pen',     label: '✏', title: 'Pen [D] — free-hand drawing' },
  { key: 'line',    label: '╱', title: 'Line [L]' },
  { key: 'rect',    label: '▭', title: 'Rectangle [R]' },
  { key: 'circle',  label: '○', title: 'Circle [O]' },
  { key: 'eraser',  label: '⌫', title: 'Eraser [Backspace] — click a stroke to remove it' },
  { key: 'token',   label: '⬡', title: 'Token [T] — select and move tokens' },
]

const DRAWING_TOOLS: DrawTool[] = ['pen', 'line', 'rect', 'circle']

const WIDTHS = [
  { value: 2,  label: '─' },
  { value: 5,  label: '━' },
  { value: 10, label: '▬' },
]

export default function DmToolbar({
  activeTool, activeColor, activeWidth, activePanel,
  onToolChange, onColorChange, onWidthChange, onPanelChange, onClearStrokes,
}: Props) {
  function toggle(panel: 'maps' | 'tokens') {
    onPanelChange(activePanel === panel ? null : panel)
  }

  const isDrawingTool = DRAWING_TOOLS.includes(activeTool)

  return (
    <div className="flex flex-col gap-1 p-2 bg-obsidian-900 border-r border-obsidian-700 w-14 items-center flex-shrink-0 overflow-y-auto">

      {/* ── Draw / ping / token / hand tools ── */}
      {DRAW_TOOLS.map(t => (
        <ToolBtn
          key={t.key}
          active={activeTool === t.key}
          title={t.title}
          onClick={() => onToolChange(t.key)}
          highlight={
            activeTool === t.key && t.key === 'pointer' ? 'bg-ember-500/20 border-ember-500' :
            activeTool === t.key && t.key === 'token'   ? 'bg-arcane-500/20 border-arcane-500' : ''
          }
        >
          <span className={`text-sm font-mono ${
            t.key === 'pointer' && activeTool === 'pointer' ? 'text-ember-400' :
            t.key === 'token'   && activeTool === 'token'   ? 'text-arcane-400' : ''
          }`}>
            {t.label}
          </span>
        </ToolBtn>
      ))}

      {/* ── Color palette — only for drawing tools ── */}
      {isDrawingTool && (
        <>
          <Divider />
          {PALETTE.map(({ name, color }) => (
            <button
              key={color} title={name}
              onClick={() => onColorChange(color)}
              className={`w-7 h-7 rounded-full border-2 transition-all flex-shrink-0 ${
                activeColor === color ? 'border-ash-100 scale-110' : 'border-obsidian-600 hover:border-ash-400'
              }`}
              style={{ backgroundColor: color }}
            />
          ))}
        </>
      )}

      {/* ── Line width — only for drawing tools ── */}
      {isDrawingTool && (
        <>
          <Divider />
          {WIDTHS.map(({ value, label }) => (
            <ToolBtn key={value} active={activeWidth === value} title={`Width: ${value}px`} onClick={() => onWidthChange(value)}>
              <span className="text-xs font-mono leading-none">{label}</span>
            </ToolBtn>
          ))}
        </>
      )}

      <Divider />

      {/* ── Panel toggles ── */}
      <ToolBtn active={activePanel === 'tokens'} title="Tokens" onClick={() => toggle('tokens')}
        highlight={activePanel === 'tokens' ? 'bg-arcane-500/20 border-arcane-500' : ''}>
        <span className={`text-sm ${activePanel === 'tokens' ? 'text-arcane-400' : ''}`}>🪙</span>
      </ToolBtn>

      <ToolBtn active={activePanel === 'maps'} title="Maps" onClick={() => toggle('maps')}
        highlight={activePanel === 'maps' ? 'bg-ember-500/20 border-ember-500' : ''}>
        <span className={`text-sm ${activePanel === 'maps' ? 'text-ember-400' : ''}`}>🗺</span>
      </ToolBtn>

      <Divider />

      {/* ── Clear drawings ── */}
      <ToolBtn active={false} title="Clear all drawings (hold to confirm)" onClick={() => {
        if (window.confirm('Clear all drawings on this map?')) onClearStrokes()
      }}>
        <span className="text-xs text-ash-500">🗑</span>
      </ToolBtn>
    </div>
  )
}

function ToolBtn({ active, title, onClick, children, highlight }: {
  active: boolean; title: string; onClick: () => void; children: React.ReactNode; highlight?: string
}) {
  return (
    <button
      title={title} onClick={onClick}
      className={`w-9 h-9 rounded flex items-center justify-center transition-all flex-shrink-0 ${
        active ? highlight || 'bg-obsidian-700 border border-obsidian-500' : 'hover:bg-obsidian-700/60 border border-transparent'
      }`}
    >
      {children}
    </button>
  )
}

function Divider() {
  return <div className="w-7 border-t border-obsidian-700 my-0.5 flex-shrink-0" />
}
