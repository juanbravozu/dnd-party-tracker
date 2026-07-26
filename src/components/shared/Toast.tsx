import { ToastItem, ToastPosition, ToastVariant } from '../../hooks/useToast'

interface Props {
  toasts: ToastItem[]
  onDismiss: (id: string) => void
}

// Must stay literal strings — Tailwind's JIT only generates CSS for classes it finds verbatim in source.
const POSITION_CLASSES: Record<ToastPosition, string> = {
  'top-left': 'top-4 left-4 items-start',
  'top-center': 'top-4 left-1/2 -translate-x-1/2 items-center',
  'top-right': 'top-4 right-4 items-end',
  'bottom-left': 'bottom-4 left-4 items-start',
  'bottom-center': 'bottom-4 left-1/2 -translate-x-1/2 items-center',
  'bottom-right': 'bottom-4 right-4 items-end',
}

const VARIANT_STYLES: Record<ToastVariant, { border: string; iconColor: string; icon: JSX.Element }> = {
  info: {
    border: 'border-arcane-500',
    iconColor: 'text-arcane-400',
    icon: (
      <svg viewBox="0 0 16 16" fill="none" strokeWidth="1.5" stroke="currentColor" className="w-4 h-4">
        <circle cx="8" cy="8" r="6.5" />
        <path d="M8 7.25v4" strokeLinecap="round" />
        <circle cx="8" cy="5" r="0.75" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  success: {
    border: 'border-jade-500',
    iconColor: 'text-jade-400',
    icon: (
      <svg viewBox="0 0 16 16" fill="none" strokeWidth="1.5" stroke="currentColor" className="w-4 h-4">
        <circle cx="8" cy="8" r="6.5" />
        <path d="M5.25 8.25l1.9 1.9 3.6-3.9" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  warning: {
    border: 'border-ember-500',
    iconColor: 'text-ember-400',
    icon: (
      <svg viewBox="0 0 16 16" fill="none" strokeWidth="1.5" stroke="currentColor" className="w-4 h-4">
        <path d="M8 1.5l7 12.5H1L8 1.5z" strokeLinejoin="round" />
        <path d="M8 6.25v3.25" strokeLinecap="round" />
        <circle cx="8" cy="11.75" r="0.75" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  error: {
    border: 'border-crimson-500',
    iconColor: 'text-crimson-400',
    icon: (
      <svg viewBox="0 0 16 16" fill="none" strokeWidth="1.5" stroke="currentColor" className="w-4 h-4">
        <circle cx="8" cy="8" r="6.5" />
        <path d="M5.75 5.75l4.5 4.5M10.25 5.75l-4.5 4.5" strokeLinecap="round" />
      </svg>
    ),
  },
}

export default function ToastViewport({ toasts, onDismiss }: Props) {
  const positions = Array.from(new Set(toasts.map(t => t.position)))

  return (
    <>
      {positions.map(position => {
        const groupToasts = toasts.filter(t => t.position === position)
        // Newest closest to the anchor edge: reverse chronological order, then flow away from that edge.
        const ordered = [...groupToasts].reverse()
        const flowClass = position.startsWith('top') ? 'flex-col' : 'flex-col-reverse'

        return (
          <div
            key={position}
            className={`fixed z-[100] flex ${flowClass} gap-2 pointer-events-none ${POSITION_CLASSES[position]}`}
          >
            {ordered.map(toast => (
              <Toast key={toast.id} toast={toast} onDismiss={onDismiss} />
            ))}
          </div>
        )
      })}
    </>
  )
}

function Toast({ toast, onDismiss }: { toast: ToastItem; onDismiss: (id: string) => void }) {
  const style = VARIANT_STYLES[toast.variant]

  return (
    <div
      role="status"
      className={`pointer-events-auto animate-slide-up w-80 max-w-[calc(100vw-2rem)] bg-obsidian-800
                  border border-obsidian-600 border-l-4 ${style.border} rounded-lg shadow-xl
                  px-3 py-2.5 flex items-start gap-2.5`}
    >
      <div className={`mt-0.5 shrink-0 ${style.iconColor}`}>{style.icon}</div>
      <div className="min-w-0 flex-1">
        {toast.title && (
          <p className="text-ash-100 text-sm font-display tracking-wide truncate">{toast.title}</p>
        )}
        <p className="text-ash-300 text-sm leading-snug break-words whitespace-pre-line">{toast.message}</p>
      </div>
      <button
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss notification"
        className="shrink-0 text-ash-500 hover:text-ash-200 transition-colors leading-none text-lg px-1"
      >
        &times;
      </button>
    </div>
  )
}
