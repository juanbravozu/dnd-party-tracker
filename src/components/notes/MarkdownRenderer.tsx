// Lightweight markdown renderer — no external deps
// Supports: headings, bold, italic, strikethrough, inline code,
//           code blocks, blockquotes, unordered/ordered lists, horizontal rules, links

interface Props {
  content: string
  className?: string
}

export default function MarkdownRenderer({ content, className = '' }: Props) {
  const html = parseMarkdown(content)
  return (
    <div
      className={`prose-dnd ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function parseInline(s: string): string {
  return s
    .replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/_(.+?)_/g, '<em>$1</em>')
    .replace(/~~(.+?)~~/g, '<del>$1</del>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>')
}

function parseMarkdown(raw: string): string {
  const lines = raw.split('\n')
  const out: string[] = []
  let i = 0
  let inUl = false
  let inOl = false
  let inCode = false
  let codeBuf: string[] = []

  function closeList() {
    if (inUl) { out.push('</ul>'); inUl = false }
    if (inOl) { out.push('</ol>'); inOl = false }
  }

  while (i < lines.length) {
    const line = lines[i]

    // Fenced code blocks
    if (line.trimStart().startsWith('```')) {
      if (!inCode) {
        closeList()
        inCode = true
        codeBuf = []
        i++; continue
      } else {
        out.push(`<pre><code>${escapeHtml(codeBuf.join('\n'))}</code></pre>`)
        inCode = false
        codeBuf = []
        i++; continue
      }
    }
    if (inCode) { codeBuf.push(line); i++; continue }

    // Horizontal rule
    if (/^[-*_]{3,}$/.test(line.trim())) {
      closeList(); out.push('<hr />'); i++; continue
    }

    // Headings
    const hm = line.match(/^(#{1,6})\s+(.+)/)
    if (hm) {
      closeList()
      const level = hm[1].length
      out.push(`<h${level}>${parseInline(hm[2])}</h${level}>`)
      i++; continue
    }

    // Blockquote
    if (line.startsWith('> ')) {
      closeList()
      out.push(`<blockquote>${parseInline(line.slice(2))}</blockquote>`)
      i++; continue
    }

    // Unordered list
    const ulm = line.match(/^[-*+]\s+(.+)/)
    if (ulm) {
      if (inOl) { out.push('</ol>'); inOl = false }
      if (!inUl) { out.push('<ul>'); inUl = true }
      out.push(`<li>${parseInline(ulm[1])}</li>`)
      i++; continue
    }

    // Ordered list
    const olm = line.match(/^\d+\.\s+(.+)/)
    if (olm) {
      if (inUl) { out.push('</ul>'); inUl = false }
      if (!inOl) { out.push('<ol>'); inOl = true }
      out.push(`<li>${parseInline(olm[1])}</li>`)
      i++; continue
    }

    closeList()

    // Empty line
    if (line.trim() === '') {
      out.push('<br />')
      i++; continue
    }

    // Paragraph
    out.push(`<p>${parseInline(line)}</p>`)
    i++
  }

  closeList()
  if (inCode) out.push(`<pre><code>${escapeHtml(codeBuf.join('\n'))}</code></pre>`)

  return out.join('')
}
