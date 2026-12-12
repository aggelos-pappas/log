import type { ThreadOpenGraph } from './threadOpenGraph'
import { unified } from 'unified'
import remarkParse from 'remark-parse'
import remarkGfm from 'remark-gfm'

interface Node {
  type: string
  url?: string
  value?: string
  children?: Node[]
  position?: { start: { offset?: number }; end: { offset?: number } }
}

export interface ThreadLink {
  start: number
  end: number
  text: string
  href: string
  preview?: ThreadOpenGraph
}

const parser = unified().use(remarkParse).use(remarkGfm)
const labelOf = (node: Node): string => node.value ?? node.children?.map(labelOf).join('') ?? ''

export function threadLinks(text: string): ThreadLink[] {
  if (!text.includes('.') && !text.includes('[') && !text.includes('<')) return []
  const links: ThreadLink[] = []
  function visit(node: Node): void {
    if (node.type === 'link' && node.url) {
      const start = node.position?.start.offset
      const end = node.position?.end.offset
      if (start === undefined || end === undefined || end <= start) return
      try {
        const url = new URL(node.url)
        if ((url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password) links.push({ start, end, text: labelOf(node) || node.url, href: url.href })
      } catch {}
      return
    }
    node.children?.forEach(visit)
  }
  visit(parser.parse(text))
  return links
}
