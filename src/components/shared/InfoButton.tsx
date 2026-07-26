import { useToast } from '../../hooks/useToast'

interface Props {
  title: string
  message: string
  className?: string
}

// Small "?" button meant to sit in the corner of a `relative`-positioned stat box.
// Pops a persistent info toast explaining how the field is calculated (or where it
// comes from, for manual fields like Deflect).
export default function InfoButton({ title, message, className = '' }: Props) {
  const { showToast } = useToast()

  return (
    <button
      type="button"
      onClick={() => showToast({ title, message, variant: 'info', duration: 'persistent' })}
      aria-label={`Info: ${title}`}
      className={`absolute top-1 right-1 w-4 h-4 rounded-full border border-obsidian-600 text-ash-400
                  text-[10px] leading-none flex items-center justify-center
                  hover:text-ash-100 hover:border-ash-400 transition-colors ${className}`}
    >
      ?
    </button>
  )
}
