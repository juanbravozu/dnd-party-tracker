import { useState } from 'react'

interface Props {
  value: number
  min?: number
  max?: number
  className?: string
  placeholder?: string
  title?: string
  id?: string
  'aria-label'?: string
  onCommit: (n: number) => void
}

// Controlled number input that allows an empty intermediate state while typing —
// otherwise mobile keyboards can't clear a field before typing a replacement value.
export default function NumInput({ value, min, max, className, placeholder, title, id, onCommit, ...rest }: Props) {
  const [draft, setDraft] = useState<string | null>(null)
  const displayed = draft !== null ? draft : String(value)

  function commit() {
    const n = parseInt(draft ?? '')
    setDraft(null)
    if (isNaN(n)) return
    const clamped = min !== undefined && max !== undefined ? Math.min(max, Math.max(min, n))
      : min !== undefined ? Math.max(min, n)
      : max !== undefined ? Math.min(max, n)
      : n
    onCommit(clamped)
  }

  return (
    <input
      id={id}
      aria-label={rest['aria-label']}
      className={className}
      type="number"
      inputMode="numeric"
      min={min}
      max={max}
      placeholder={placeholder}
      title={title}
      value={displayed}
      onChange={e => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={e => {
        if (e.key === 'Enter') {
          commit()
          ;(e.target as HTMLInputElement).blur()
        }
      }}
    />
  )
}
