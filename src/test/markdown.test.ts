import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { createElement } from 'react'
import MarkdownRenderer from '../components/notes/MarkdownRenderer'

function renderMarkdown(content: string): HTMLElement {
  const { container } = render(createElement(MarkdownRenderer, { content }))
  return container
}

describe('MarkdownRenderer', () => {
  it('renders an <h1> for a level-1 heading', () => {
    const container = renderMarkdown('# Heading')
    const h1 = container.querySelector('h1')
    expect(h1).not.toBeNull()
    expect(h1?.textContent).toBe('Heading')
  })

  it('renders an <h2> for a level-2 heading', () => {
    const container = renderMarkdown('## Heading')
    const h2 = container.querySelector('h2')
    expect(h2).not.toBeNull()
    expect(h2?.textContent).toBe('Heading')
  })

  it('renders <strong> for bold text', () => {
    const container = renderMarkdown('**bold**')
    expect(container.querySelector('strong')?.textContent).toBe('bold')
  })

  it('renders <em> for italic text', () => {
    const container = renderMarkdown('*italic*')
    expect(container.querySelector('em')?.textContent).toBe('italic')
  })

  it('renders <del> for strikethrough text', () => {
    const container = renderMarkdown('~~strike~~')
    expect(container.querySelector('del')?.textContent).toBe('strike')
  })

  it('renders <code> for inline code', () => {
    const container = renderMarkdown('`code`')
    expect(container.querySelector('code')?.textContent).toBe('code')
  })

  it('renders <ul><li> for an unordered list item', () => {
    const container = renderMarkdown('- item')
    const li = container.querySelector('ul > li')
    expect(li).not.toBeNull()
    expect(li?.textContent).toBe('item')
  })

  it('renders <ol><li> for an ordered list item', () => {
    const container = renderMarkdown('1. item')
    const li = container.querySelector('ol > li')
    expect(li).not.toBeNull()
    expect(li?.textContent).toBe('item')
  })

  it('renders <blockquote> for a quote', () => {
    const container = renderMarkdown('> quote')
    expect(container.querySelector('blockquote')?.textContent).toBe('quote')
  })

  it('renders <hr> for a horizontal rule', () => {
    const container = renderMarkdown('---')
    expect(container.querySelector('hr')).not.toBeNull()
  })

  it('renders <a href="url"> for a link', () => {
    const container = renderMarkdown('[text](url)')
    const a = container.querySelector('a')
    expect(a).not.toBeNull()
    expect(a?.getAttribute('href')).toBe('url')
    expect(a?.textContent).toBe('text')
  })

  it('renders <pre><code> for a fenced code block', () => {
    const container = renderMarkdown('```\nconst x = 1\n```')
    const pre = container.querySelector('pre')
    expect(pre).not.toBeNull()
    const code = pre?.querySelector('code')
    expect(code).not.toBeNull()
    expect(code?.textContent).toBe('const x = 1')
  })

  it('escapes HTML special characters in code blocks instead of rendering them', () => {
    const container = renderMarkdown('```\n<div class="x">&</div>\n```')
    const code = container.querySelector('pre > code')
    expect(code).not.toBeNull()
    expect(code?.querySelector('div')).toBeNull()
    expect(code?.textContent).toBe('<div class="x">&</div>')
  })

  it('renders without crashing for an empty string', () => {
    expect(() => renderMarkdown('')).not.toThrow()
  })

  it('renders multiple <br /> elements between multiple paragraphs', () => {
    const container = renderMarkdown('Paragraph one\n\nParagraph two\n\nParagraph three')
    const paragraphs = container.querySelectorAll('p')
    const breaks = container.querySelectorAll('br')
    expect(paragraphs.length).toBe(3)
    expect(breaks.length).toBeGreaterThanOrEqual(2)
  })
})