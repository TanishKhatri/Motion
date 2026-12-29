import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import {
  ChevronDown, ChevronRight, Ellipsis, FileText, LogOut, PanelLeftClose, Pencil, Plus, Search, SquarePlus,
  SquarePen, Star, Trash2,
} from 'lucide-react'
import type { User } from './api'
import { pageName, type Changes, type Page } from './usePages'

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
  tabbed: boolean
  close: () => void
  logout: () => void
  create: (parentId?: string) => void
  navigate: (id: string, separate?: boolean) => void
  update: (page: Page, changes: Changes) => void
  search: () => void
  trash: () => void
}

type RowProps = Pick<SidebarProps, 'current' | 'navigate' | 'update' | 'busy' | 'tabbed'> & {
  page: Page
  level?: number
  children?: ReactNode
  addChild?: () => void
}

function PageRow({ page, level = 0, current, navigate, update, busy, tabbed, children, addChild }: RowProps) {
  const [renaming, setRenaming] = useState(false)
  const menuId = useId()
  const menu = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const name = pageName(page)

  function openMenu(x?: number, y?: number) {
    const popup = menu.current!
    const button = trigger.current!
    const rect = button.getBoundingClientRect()
    popup.showPopover({ source: button })
    popup.style.left = Math.max(8, Math.min(x ?? rect.left, innerWidth - popup.offsetWidth - 8)) + 'px'
    popup.style.top = Math.max(8, Math.min(y ?? rect.bottom, innerHeight - popup.offsetHeight - 8)) + 'px'
    popup.querySelector('button')?.focus({ preventScroll: true })
  }

  function menuKeys(event: KeyboardEvent<HTMLDivElement>) {
    const buttons = Array.from(event.currentTarget.querySelectorAll('button'))
    const index = buttons.indexOf(event.target as HTMLButtonElement)
    const last = buttons.length - 1
    const positions: Record<string, number> = {
      ArrowDown: index === last ? 0 : index + 1, ArrowUp: index === 0 ? last : index - 1, Home: 0, End: last,
    }
    if (event.key === 'Tab' || event.key === 'Escape') {
      if (event.key === 'Escape') event.preventDefault()
      event.currentTarget.hidePopover()
      trigger.current?.focus()
    } else if (Object.hasOwn(positions, event.key)) {
      event.preventDefault()
      buttons[positions[event.key]].focus()
    }
  }

  return <div className={addChild ? 'nav-row' : 'nav-row pinned'}
    style={addChild ? { paddingLeft: Math.min(level, 5) * 14 } : undefined}
    onPointerUp={event => {
      // An earlier popover would be light-dismissed by the same right click.
      if (event.button === 2 && !renaming && !menu.current?.contains(event.target as Node)) {
        openMenu(event.clientX, event.clientY)
      }
    }}
    onContextMenu={event => {
      if (renaming || menu.current?.contains(event.target as Node)) return
      event.preventDefault()
      if (!event.buttons && !menu.current?.matches(':popover-open')) openMenu(event.clientX, event.clientY)
    }}>
    {children}
    {renaming ? <input className="rename" aria-label="Page name" autoFocus maxLength={200}
      defaultValue={page.title} placeholder="Untitled" onFocus={e => e.currentTarget.select()}
      onBlur={e => {
        const title = e.currentTarget.value.trim()
        if (title !== page.title) update(page, { title })
        setRenaming(false)
      }}
      onKeyDown={e => {
        if (e.nativeEvent.isComposing || e.keyCode === 229) return
        if (e.key === 'Escape') {
          e.preventDefault()
          e.currentTarget.value = page.title
        }
        if (e.key === 'Escape' || e.key === 'Enter') trigger.current?.focus()
      }} /> :
      <button className="page-link" onClick={e => navigate(page.id, e.ctrlKey || e.metaKey)}
        onKeyDown={e => {
          if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
            e.preventDefault()
            openMenu()
          }
        }}
        aria-current={current?.id === page.id ? 'page' : undefined} title={name}>
        <PageLabel page={page} />
      </button>}
    <button ref={trigger} className="small-btn row-options" aria-label={'Actions for ' + name}
      aria-haspopup="menu" popoverTarget={menuId} onClick={e => {
        e.preventDefault()
        if (menu.current?.matches(':popover-open')) menu.current.hidePopover()
        else openMenu()
      }}><Ellipsis /></button>
    <div ref={menu} id={menuId} popover="auto" role="menu" aria-label={'Actions for ' + name}
      className="row-menu" onKeyDown={menuKeys} onClick={() => menu.current?.hidePopover()}>
      {tabbed && <button role="menuitem" tabIndex={-1} onClick={() => navigate(page.id, true)}>
        <SquarePlus /> Open in new tab
      </button>}
      <button role="menuitem" tabIndex={-1} onClick={() => update(page, { favorite: !page.favorite })}>
        <Star /> {page.favorite ? 'Unfavorite' : 'Favorite'}
      </button>
      <button role="menuitem" tabIndex={-1} onClick={() => setRenaming(true)}><Pencil /> Rename</button>
      <button role="menuitem" tabIndex={-1} className="danger" onClick={() => update(page, { trashed: true })}>
        <Trash2 /> Delete
      </button>
    </div>
    {addChild && <button className="small-btn add-child" title={'Add a subpage to ' + name}
      disabled={busy} onClick={addChild}><Plus /></button>}
  </div>
}

export default function Navigation({
  user, pages, current, trail, busy, tabbed, close, logout, create, navigate, update, search, trash,
}: SidebarProps) {
  const [expanded, setExpanded] = useState(new Map<string, boolean>())
  const favorites = pages.filter(p => p.favorite)
  const children = new Map<string | null, Page[]>()
  for (const page of pages) {
    const list = children.get(page.parentId) ?? []
    list.push(page)
    children.set(page.parentId, list)
  }

  const rowProps = { current, navigate, update, busy, tabbed }

  function tree(parentId: string | null, level = 0) {
    return children.get(parentId)?.map(page => {
      const open = expanded.get(page.id) ?? trail.includes(page)
      return <li key={page.id}>
        <PageRow {...rowProps} page={page} level={level} addChild={() => create(page.id)}>
          {children.has(page.id) ?
            <button className="small-btn" aria-label={'Toggle ' + pageName(page)} aria-expanded={open}
              onClick={() => {
                setExpanded(new Map(expanded).set(page.id, !open))
              }}>
              {open ? <ChevronDown /> : <ChevronRight />}
            </button> : <span className="spacer" />}
        </PageRow>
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
        {favorites.map(page => <PageRow key={page.id} page={page} {...rowProps} />)}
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
