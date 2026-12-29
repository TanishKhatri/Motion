import { useLayoutEffect, useRef, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { PageLabel } from './Navigation'
import { firstVisibleTab, type Tabs } from './tabs'
import { pageName, type Page } from './usePages'

type Props = {
  tabs: Tabs
  byId: Map<string, Page>
  navigate: (id: string, separate?: boolean) => void
  close: (id: string) => void
  newTab: () => void
}

export default function PageTabs({ tabs, byId, navigate, close, newTab }: Props) {
  const bar = useRef<HTMLElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const active = useRef<HTMLAnchorElement>(null)
  const [capacity, setCapacity] = useState(1)
  const [start, setStart] = useState(0)
  const first = firstVisibleTab(tabs, capacity, start)
  if (first !== start) setStart(first)
  const visible = tabs.ids.slice(first, first + capacity)

  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
      // Reserve space for + and allow each tab at least 6.5rem before truncating the row.
      setCapacity(Math.max(1, Math.floor((entry.contentRect.width / rem - 2.5) / 6.5)))
    })
    observer.observe(bar.current!)
    return () => observer.disconnect()
  }, [])

  function closeTab(id: string) {
    close(id)
    if (tabs.ids.length > 1) requestAnimationFrame(() => active.current?.focus())
  }

  return <nav ref={bar} className="page-tabs" aria-label="Page tabs">
    <ul ref={list}>
      {visible.map((id, index) => {
        const page = byId.get(id)!
        const name = pageName(page)
        const selected = id === tabs.selected
        return <li key={id}>
          <a href={'#' + id} title={name} ref={selected ? active : null}
            aria-current={selected ? 'page' : undefined}
            onClick={event => {
              event.preventDefault()
              navigate(id)
            }}
            onKeyDown={event => {
              const last = visible.length - 1
              const positions: Record<string, number> = {
                ArrowLeft: index ? index - 1 : last, ArrowRight: index === last ? 0 : index + 1,
                Home: 0, End: last,
              }
              if (Object.hasOwn(positions, event.key)) {
                event.preventDefault()
                list.current?.querySelectorAll('a')[positions[event.key]].focus()
              } else if (event.key === 'Delete') closeTab(id)
            }}>
            <PageLabel page={page} />
          </a>
          <button className="small-btn" aria-label={'Close tab ' + name} title="Close tab"
            onClick={() => closeTab(id)}><X /></button>
        </li>
      })}
    </ul>
    <button className="icon-btn" aria-label="New tab" title="New tab" aria-haspopup="dialog" onClick={newTab}>
      <Plus />
    </button>
  </nav>
}
