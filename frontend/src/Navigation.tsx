import { useState } from 'react'
import {
  ChevronDown, ChevronRight, FileText, LogOut, PanelLeftClose, Plus, Search, SquarePen, Trash2,
} from 'lucide-react'
import type { User } from './api'
import { pageName, type Page } from './usePages'

export function PageLabel({ page }: { page: Page }) {
  return <>
    {page.icon ? <span className="mini-icon" aria-hidden="true">{page.icon}</span> : <FileText size={17} />}
    <span className="truncate">{pageName(page)}</span>
  </>
}

type SidebarProps = {
  user: User
  pages: Page[]
  current?: Page
  trail: Page[]
  busy: boolean
  close: () => void
  logout: () => void
  create: (parentId?: string) => void
  navigate: (id: string) => void
  search: () => void
  trash: () => void
}

export default function Navigation({
  user, pages, current, trail, busy, close, logout, create, navigate, search, trash,
}: SidebarProps) {
  const [expanded, setExpanded] = useState(new Map<string, boolean>())
  const favorites = pages.filter(p => p.favorite)
  const children = new Map<string | null, Page[]>()
  for (const page of pages) {
    const list = children.get(page.parentId) ?? []
    list.push(page)
    children.set(page.parentId, list)
  }

  function link(page: Page) {
    return <button className="page-link" onClick={() => navigate(page.id)}
      aria-current={current?.id === page.id ? 'page' : undefined} title={pageName(page)}>
      <PageLabel page={page} />
    </button>
  }

  function tree(parentId: string | null, level = 0) {
    return children.get(parentId)?.map(page => {
      const open = expanded.get(page.id) ?? trail.includes(page)
      return <li key={page.id}>
        <div className="nav-row" style={{ paddingLeft: Math.min(level, 5) * 14 }}>
          {children.has(page.id) ?
            <button className="small-btn" aria-label={'Toggle ' + pageName(page)} aria-expanded={open}
              onClick={() => {
                setExpanded(new Map(expanded).set(page.id, !open))
              }}>
              {open ? <ChevronDown /> : <ChevronRight />}
            </button> : <span className="spacer" />}
          {link(page)}
          <button className="small-btn add-child" title={'Add a subpage to ' + pageName(page)}
            disabled={busy} onClick={() => create(page.id)}><Plus /></button>
        </div>
        {open && children.has(page.id) && <ul>{tree(page.id, level + 1)}</ul>}
      </li>
    })
  }

  return <nav className="sidebar" aria-label="Workspace">
    <div className="sidebar-head">
      <div className="brand"><img src="/favicon.svg" alt="" width="26" height="26" />Motion</div>
      <button className="icon-btn" title="Close sidebar" onClick={close}><PanelLeftClose /></button>
    </div>
    <button className="nav-action" onClick={search}><Search /> Search <kbd>Ctrl K</kbd></button>
    <button className="nav-action" disabled={busy} onClick={() => create()}><SquarePen /> New page</button>
    <div className="page-list">
      {favorites.length > 0 && <>
        <h2>Favorites</h2>
        {favorites.map(page => <div key={page.id} className="nav-row pinned">{link(page)}</div>)}
      </>}
      <h2>Private <button className="small-btn" title="Add private page" disabled={busy}
        onClick={() => create()}><Plus /></button></h2>
      {pages.length ? <ul>{tree(null)}</ul> : <p>No pages yet</p>}
    </div>
    <button className="nav-action" onClick={trash}><Trash2 /> Trash</button>
    <div className="account">
      <span className="avatar">{user.email[0].toUpperCase()}</span>
      <span className="truncate" title={user.email}>{user.email}</span>
      <button className="icon-btn" onClick={logout} title="Log out"><LogOut /></button>
    </div>
  </nav>
}
