import { useRef, useState } from 'react'
import MarkdownRenderer from './MarkdownRenderer'

interface Props {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  minHeight?: string
  saving?: boolean
}

// Toolbar action: wraps selection or inserts at cursor
interface ToolbarAction {
  label: string
  title: string
  prefix: string
  suffix: string
  block?: boolean      // insert on its own line
  placeholder?: string // text to insert if nothing selected
}

const TOOLBAR: ToolbarAction[] = [
  { label: 'B',   title: 'Bold',          prefix: '**',  suffix: '**',  placeholder: 'bold text' },
  { label: 'I',   title: 'Italic',        prefix: '*',   suffix: '*',   placeholder: 'italic text' },
  { label: 'S',   title: 'Strikethrough', prefix: '~~',  suffix: '~~',  placeholder: 'text' },
  { label: 'H1',  title: 'Heading 1',     prefix: '# ',  suffix: '',    block: true, placeholder: 'Heading' },
  { label: 'H2',  title: 'Heading 2',     prefix: '## ', suffix: '',    block: true, placeholder: 'Heading' },
  { label: 'H3',  title: 'Heading 3',     prefix: '### ',suffix: '',    block: true, placeholder: 'Heading' },
  { label: '`',   title: 'Inline code',   prefix: '`',   suffix: '`',   placeholder: 'code' },
  { label: '```', title: 'Code block',    prefix: '```\n',suffix: '\n```', block: true, placeholder: 'code here' },
  { label: '❝',   title: 'Blockquote',    prefix: '> ',  suffix: '',    block: true, placeholder: 'quote' },
  { label: '—',   title: 'Divider',       prefix: '\n---\n', suffix: '', block: true, placeholder: '' },
  { label: '•',   title: 'Bullet list',   prefix: '- ',  suffix: '',    block: true, placeholder: 'item' },
  { label: '1.',  title: 'Numbered list', prefix: '1. ', suffix: '',    block: true, placeholder: 'item' },
]

export default function MarkdownEditor({ value, onChange, placeholder, minHeight = '200px', saving }: Props) {
  const [preview, setPreview] = useState(false)
  const ref = useRef<HTMLTextAreaElement>(null)

  function applyAction(action: ToolbarAction) {
    const el = ref.current
    if (!el) return
    const start = el.selectionStart
    const end = el.selectionEnd
    const selected = value.slice(start, end) || action.placeholder || ''

    let before = value.slice(0, start)
    const after = value.slice(end)

    // For block actions, ensure we're on a new line
    if (action.block && before.length > 0 && !before.endsWith('\n')) {
      before += '\n'
    }

    const inserted = action.prefix + selected + action.suffix
    const next = before + inserted + after
    onChange(next)

    // Restore cursor position after React re-render
    requestAnimationFrame(() => {
      if (!ref.current) return
      const cursor = before.length + action.prefix.length + selected.length + action.suffix.length
      ref.current.focus()
      ref.current.setSelectionRange(cursor, cursor)
    })
  }

  return (
    <div className="flex flex-col gap-2">
      {/* Toolbar */}
      <div className="flex items-center gap-1 flex-wrap border-b border-obsidian-700 pb-2">
        {TOOLBAR.map(action => (
          <button
            key={action.title}
            type="button"
            title={action.title}
            onClick={() => { if (!preview) applyAction(action) }}
            className={`px-2 py-0.5 rounded text-xs font-mono transition-colors ${
              preview
                ? 'text-ash-700 cursor-default'
                : 'text-ash-400 hover:text-ash-100 hover:bg-obsidian-700'
            }`}
          >
            {action.label}
          </button>
        ))}

        {/* Spacer */}
        <div className="flex-1" />

        {/* Saving indicator */}
        {saving && <span className="text-ash-400 text-xs mr-2">Saving…</span>}

        {/* Edit / Preview toggle */}
        <div className="flex rounded overflow-hidden border border-obsidian-700">
          <button
            type="button"
            onClick={() => setPreview(false)}
            className={`px-2.5 py-0.5 text-xs font-display tracking-wide transition-colors ${
              !preview ? 'bg-obsidian-700 text-ash-200' : 'text-ash-400 hover:text-ash-300'
            }`}
          >
            Edit
          </button>
          <button
            type="button"
            onClick={() => setPreview(true)}
            className={`px-2.5 py-0.5 text-xs font-display tracking-wide transition-colors ${
              preview ? 'bg-obsidian-700 text-ash-200' : 'text-ash-400 hover:text-ash-300'
            }`}
          >
            Preview
          </button>
        </div>
      </div>

      {/* Editor / Preview area */}
      {preview ? (
        <div style={{ minHeight }} className="px-1 py-2 overflow-y-auto">
          {value.trim()
            ? <MarkdownRenderer content={value} />
            : <p className="text-ash-400 text-sm italic">Nothing to preview yet.</p>
          }
        </div>
      ) : (
        <textarea
          ref={ref}
          className="input resize-y font-mono text-sm leading-relaxed"
          style={{ minHeight }}
          value={value}
          placeholder={placeholder}
          onChange={e => onChange(e.target.value)}
          spellCheck
        />
      )}

      {/* Markdown hint */}
      {!preview && (
        <p className="text-ash-700 text-xs">
          **bold** · *italic* · # Heading · - list · `code` · &gt; quote
        </p>
      )}
    </div>
  )
}
