interface HpBarProps {
  current: number
  max: number
  temp?: number
  size?: 'sm' | 'md'
}

export default function HpBar({ current, max, temp = 0, size = 'sm' }: HpBarProps) {
  const pct = max > 0 ? Math.min(100, (current / max) * 100) : 0
  const color =
    pct > 60 ? 'bg-jade-500' :
    pct > 30 ? 'bg-ember-400' :
    pct > 0  ? 'bg-crimson-500' :
               'bg-crimson-700'

  const h = size === 'md' ? 'h-2' : 'h-1.5'

  return (
    <div>
      <div className={`hp-bar-bg ${h}`}>
        <div className={`hp-bar-fill ${color}`} style={{ width: `${pct}%` }} />
      </div>
      {temp > 0 && (
        <div className="mt-0.5 h-1 rounded-full bg-arcane-500/40 overflow-hidden">
          <div className="h-full bg-arcane-400 rounded-full" style={{ width: `${Math.min(100, (temp / max) * 100)}%` }} />
        </div>
      )}
    </div>
  )
}
