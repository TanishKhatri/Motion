import { useEffect, useRef, useState, type ReactNode } from 'react'
import { CornerUpLeft, LockKeyhole, Search, Trash2, X } from 'lucide-react'
import { PageLabel } from './Navigation'
import { pageName, type Page } from './usePages'

export function Dialog({ title, children, close, drawer = false }: {
  title: string; children: ReactNode; close: () => void; drawer?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    dialog.querySelector('input')?.focus()
    return () => dialog.close()
  }, [])
  return <dialog ref={ref} aria-label={title} className={drawer ? 'drawer' : 'modal'}
    onCancel={close} onClick={e => { if (e.target === e.currentTarget) close() }}>
    <div>
      {!drawer && <header><h2>{title}</h2>
        <button className="icon-btn" title="Close" onClick={close}><X /></button>
      </header>}
      {children}
    </div>
  </dialog>
}

const icons = ['👋', '⭐', '💡', '📝', '📚', '📌', '🗂️', '📅', '✅', '🎯', '🚀', '⚡',
  '🔖', '🎨', '🎵', '🎧', '📷', '💻', '🧠', '🛠️', '🏠', '💛', '🍀', '🌱', '🌻', '🌲',
  '🌎', '🌙', '☀️', '⛰️', '🌊', '🐱', '🐶', '🥑', '🍕', '☕']

export function IconPicker({ choose }: { choose: (icon: string | null) => void }) {
  return <>
    <div className="icons">{icons.map(icon =>
      <button key={icon} onClick={() => choose(icon)}>{icon}</button>)}</div>
    <button className="dialog-row" onClick={() => choose(null)}><X size={16} /> Remove icon</button>
  </>
}

function plainText(value: unknown): string {
  if (Array.isArray(value)) return value.map(plainText).join(' ')
  if (!value || typeof value !== 'object') return ''
  if ('text' in value && typeof value.text === 'string') return value.text
  return ['content', 'children', 'rows', 'cells'].map(key =>
    plainText((value as Record<string, unknown>)[key])).join(' ')
}

export function PagePicker({ pages, select, moving, tabs = [] }: {
  pages: Page[]; select: (page: Page | null, separate?: boolean) => void; moving: boolean; tabs?: string[]
}) {
  const [query, setQuery] = useState('')
  const term = query.toLowerCase().trim()
  const open = new Set(tabs)
  const results = pages.filter(page => pageName(page).toLowerCase().includes(term) ||
    (!moving && plainText(page.content).toLowerCase().includes(term)))
  if (open.size) results.sort((a, b) => Number(open.has(b.id)) - Number(open.has(a.id)))
  return <search>
    <label className="search-field"><Search size={18} />
      <input type="search" autoFocus aria-label="Search pages" value={query} placeholder={moving ? 'Find a parent page' : 'Search titles and content'}
        onChange={e => setQuery(e.target.value)} onKeyDown={e => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229 && results[0]) {
            select(results[0], e.ctrlKey || e.metaKey)
          }
        }} />
    </label>
    <div className="dialog-list">
      {moving && !term && <button className="dialog-row" onClick={() => select(null)}>
        <LockKeyhole size={16} /> Private pages</button>}
      {!results.length && (!moving || term) && <p role="status">No pages found.</p>}
      {results.map(page => <button key={page.id} className="dialog-row"
        onClick={e => select(page, e.ctrlKey || e.metaKey)}>
        <PageLabel page={page} />
        {open.has(page.id) && <small>Open tab</small>}
      </button>)}
    </div>
  </search>
}

export function Trash({ pages, restore, remove, busy }: {
  pages: Page[]; restore: (page: Page) => void; remove: (id: string) => void; busy: boolean
}) {
  const [confirm, setConfirm] = useState<Page | null>(null)
  if (confirm) return <>
    <p>Delete “{pageName(confirm)}” and all its subpages forever? This can’t be undone.</p>
    <div className="confirm">
      <button onClick={() => setConfirm(null)}>Cancel</button>
      <button className="danger" disabled={busy} onClick={() => remove(confirm.id)}>Delete forever</button>
    </div>
  </>
  return <div className="dialog-list">
    {!pages.length && <p>Trash is empty.</p>}
    {pages.map(page => <div className="dialog-row" key={page.id}>
      <PageLabel page={page} />
      <button className="icon-btn" title={'Restore ' + pageName(page)} onClick={() => restore(page)}><CornerUpLeft /></button>
      <button className="icon-btn" title={'Delete ' + pageName(page) + ' forever'} onClick={() => setConfirm(page)}><Trash2 /></button>
    </div>)}
  </div>
}
