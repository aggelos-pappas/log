import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'

const FADE = '24px'

function maskOf(left: boolean, right: boolean): string | undefined {
  if (!left && !right) return undefined
  return `linear-gradient(to right, ${left ? `transparent, black ${FADE}` : 'black, black'}, ${right ? `black calc(100% - ${FADE}), transparent` : 'black, black'})`
}

export function PillRow({ label, items, render, id }: { label: string; items: readonly string[]; render: (item: string) => ReactNode; id?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ left: false, right: false })
  const measure = useCallback(() => {
    const row = ref.current
    if (!row) return
    const left = row.scrollLeft > 1
    const right = row.scrollLeft + row.clientWidth < row.scrollWidth - 1
    setEdges((now) => (now.left === left && now.right === right ? now : { left, right }))
  }, [])
  useEffect(() => {
    measure()
    const row = ref.current
    if (!row) return
    const observer = new ResizeObserver(measure)
    observer.observe(row)
    return () => observer.disconnect()
  }, [measure, items])
  if (!items.length) return <span className="text-slate-400">—</span>
  const mask = maskOf(edges.left, edges.right)
  return <div ref={ref} role="list" aria-label={label} tabIndex={0} onScroll={measure} data-pill-row={id} data-fade={`${edges.left ? 'left' : ''}${edges.right ? 'right' : ''}`} style={mask ? { maskImage: mask, WebkitMaskImage: mask } : undefined} className="flex gap-1 overflow-x-auto whitespace-nowrap pb-1 outline-none [scrollbar-width:thin] focus-visible:ring-2 focus-visible:ring-blue-400">
    {items.map((item) => <span role="listitem" key={item} className="shrink-0">{render(item)}</span>)}
  </div>
}
