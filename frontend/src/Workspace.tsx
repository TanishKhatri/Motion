import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Check, ChevronRight, Copy, Ellipsis, FilePlus2, FolderInput, Menu, PanelLeftOpen, Plus, Star, Trash2, X,
} from 'lucide-react'
import type { User } from './api'
import { Dialog, IconPicker, PagePicker, Trash } from './Dialogs'
import Navigation, { PageLabel } from './Navigation'
import PageTabs from './PageTabs'
import { filterTabs, openTab, type Tabs } from './tabs'
import { ancestors, pageName, usePages, type Changes, type Page } from './usePages'
import './Workspace.css'

const Editor = lazy(() => import('./Editor'))
const mobileLayout = window.matchMedia('(width <= 820px)')
type Modal = 'New tab' | 'Search' | 'Trash' | 'Choose an icon' | 'Move page' | 'Sidebar'

function initialTabs(storageKey: string): Tabs {
  const selected = location.hash.slice(1)
  const saved = mobileLayout.matches ? [] : sessionStorage.getItem(storageKey)?.split(',') ?? []
  return { ids: [...new Set([...saved, selected])], selected }
}

// Keep navigation available if a document or the editor bundle cannot load.
class EditorBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (this.state.failed) return <p className="loading" role="alert">
      Could not open the editor. <button onClick={() => location.reload()}>Reload</button>
    </p>
    return <Suspense fallback={<p className="loading" role="status">Loading editor…</p>}>
      {this.props.children}
    </Suspense>
  }
}

export default function Workspace({ user, logout }: { user: User; logout: () => void }) {
  const {
    pages, loading, busy, saving, error, saveError, conflict, saveCopy, create, edit, flush, remove, setError,
  } = usePages()
  const [mobile, setMobile] = useState(mobileLayout.matches)
  const [editorBar, setEditorBar] = useState<HTMLDivElement | null>(null)
  const storageKey = 'motion.tabs.' + user.id
  const [tabs, setTabs] = useState(() => initialTabs(storageKey))
  const [collapsed, setCollapsed] = useState(false)
  const [modal, setModal] = useState<Modal | null>(null)
  const actions = useRef<HTMLDivElement>(null)
  const scrollPositions = useRef(new Map<string, number>())
  const byId = new Map(pages.map(p => [p.id, p]))
  const visible = pages.filter(p => !ancestors(p, byId).some(parent => parent.trashed))
  const active = visible.filter(p => !p.trashed)
  const activeIds = new Set(active.map(p => p.id))
  const current = active.find(p => p.id === tabs.selected)
  const trail = current ? ancestors(current, byId) : []
  const subpages = pages.filter(p => p.parentId === current?.id)

  if (!loading) {
    const fallback = active.find(p => !p.parentId)?.id
    const available = filterTabs(tabs, id => activeIds.has(id), fallback)
    if (available !== tabs) setTabs(available)
  }

  useEffect(() => {
    function changeLayout() {
      setMobile(mobileLayout.matches)
      setTabs(initialTabs(storageKey))
      setModal(previous => previous === 'New tab' || previous === 'Sidebar' ? null : previous)
    }
    function navigateBack() {
      const id = location.hash.slice(1)
      setTabs(previous => openTab(previous, id))
      setModal(null)
    }
    function shortcuts(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !window.getSelection()?.toString()) {
        e.preventDefault()
        setModal('Search')
      }
    }
    mobileLayout.addEventListener('change', changeLayout)
    window.addEventListener('hashchange', navigateBack)
    window.addEventListener('keydown', shortcuts)
    return () => {
      mobileLayout.removeEventListener('change', changeLayout)
      window.removeEventListener('hashchange', navigateBack)
      window.removeEventListener('keydown', shortcuts)
    }
  }, [storageKey])

  useEffect(() => {
    if (loading) return
    const positions = scrollPositions.current
    for (const id of positions.keys()) if (!tabs.ids.includes(id)) positions.delete(id)
    if (!mobile) sessionStorage.setItem(storageKey, tabs.ids.join(','))
    if (tabs.selected !== location.hash.slice(1)) {
      history.replaceState(null, '', tabs.selected ? '#' + tabs.selected : location.pathname + location.search)
    }
  }, [loading, tabs, storageKey, mobile])

  // Keep each tab's reading position while mounting just one editor.
  const restoreScroll = useCallback((element: HTMLElement | null) => {
    if (element) element.scrollTop = scrollPositions.current.get(tabs.selected) ?? 0
  }, [tabs.selected])

  function navigate(id: string, separate = false) {
    setModal(null)
    setTabs(previous => openTab(previous, id, separate && !mobile))
    if (id !== location.hash.slice(1)) history.pushState(null, '', '#' + id)
    if (saving && !saveError) void flush()
  }

  async function add(parentId: string | null = null, source?: Page, insert?: (pageId: string) => void) {
    if (busy) return
    setModal(null)
    const page = await create(parentId, source)
    if (!page) return
    insert?.(page.id)
    navigate(page.id, modal === 'New tab')
  }

  function updatePage(page: Page, changes: Changes) {
    edit(page.id, changes, true)
    if (changes.trashed && page.parentId && tabs.ids.length === 1 && (page === current || trail.includes(page))) {
      setTabs(openTab(tabs, page.parentId))
    }
  }

  const navigation = <Navigation user={user} pages={active} current={current} trail={trail} update={updatePage} tabbed={!mobile}
    busy={busy} close={() => modal === 'Sidebar' ? setModal(null) : setCollapsed(true)}
    search={() => setModal('Search')} trash={() => setModal('Trash')} create={add} navigate={navigate}
    logout={async () => {
      setModal(null)
      if (await flush()) logout()
    }} />

  if (loading) return <main className="centered">
    {error ? <p role="alert">{error} <button onClick={() => location.reload()}>Retry</button></p>
      : <p role="status">Loading pages…</p>}
  </main>

  return <div className="workspace">
    <title>{current ? pageName(current) + ' · Motion' : 'Motion'}</title>
    {!mobile && !collapsed && <aside>{navigation}</aside>}
    <main className="canvas">
      <header className="topbar">
        {mobile ? <>
          <button className="icon-btn" title="Open navigation" onClick={() => setModal('Sidebar')}><Menu /></button>
          {current && <div className="mobile-title"><PageLabel page={current} /></div>}
        </> : <>
          {collapsed && <button className="icon-btn" title="Open sidebar" onClick={() => setCollapsed(false)}>
            <PanelLeftOpen /></button>}
          <PageTabs tabs={tabs} byId={byId} navigate={navigate} newTab={() => setModal('New tab')}
            close={id => {
              setTabs(filterTabs(tabs, key => key !== id))
              if (tabs.ids.length === 1) setModal('New tab')
              if (saving && !saveError) void flush()
            }} />
        </>}
        {current && <>
          <span className="save-status" role="status">
            {!saving && <Check size={15} />}{saveError ? 'Unsaved' : saving ? 'Saving…' : 'Saved'}
          </span>
          <button className="icon-btn star" aria-pressed={current.favorite}
            title={current.favorite ? 'Remove from favorites' : 'Add to favorites'}
            onClick={() => edit(current.id, { favorite: !current.favorite }, true)}>
            <Star fill={current.favorite ? 'currentColor' : 'none'} />
          </button>
          <button className="icon-btn" title="Page options" popoverTarget="page-actions"><Ellipsis /></button>
          <div popover="auto" ref={actions} id="page-actions" onClick={() => actions.current?.hidePopover()}>
            <button disabled={busy} onClick={() => add(current.id)}><FilePlus2 /> Add subpage</button>
            <button disabled={busy} onClick={() => add(current.parentId, current)}><Copy /> Duplicate page</button>
            <button onClick={() => setModal('Move page')}><FolderInput /> Move to</button>
            <button className="danger" onClick={() => updatePage(current, { trashed: true })}>
              <Trash2 /> Move to trash
            </button>
          </div>
        </>}
      </header>
      {!mobile && current && trail.length > 0 && <nav aria-label="Breadcrumb" className="crumbs">
        {trail.map(p => <span key={p.id}><button onClick={e => navigate(p.id, e.ctrlKey || e.metaKey)}>
          {pageName(p)}</button><ChevronRight size={14} /></span>)}
        <PageLabel page={current} />
      </nav>}
      {(error || saveError) && <div className="error-bar" role="alert">
        {error || (conflict ? '“' + pageName(conflict) + '” changed in another tab or was deleted.' : saveError)}
        {conflict && !error ? <button disabled={busy} onClick={saveCopy}>Save as copy</button>
          : saveError && !error ? <button onClick={flush}>Retry</button> :
          <button className="icon-btn" title="Dismiss" onClick={() => setError('')}><X /></button>}
      </div>}
      {current ? <section ref={restoreScroll} key={current.id} className="page-scroll" aria-label={pageName(current)}
        onScroll={e => scrollPositions.current.set(current.id, e.currentTarget.scrollTop)}>
        <EditorBoundary>
          <Editor page={current} editorBar={editorBar} change={changes => edit(current.id, changes)} navigate={navigate}
            chooseIcon={() => setModal('Choose an icon')} subpages={subpages}
            addChild={insert => add(current.id, undefined, insert)}
            setTrashed={(id, trashed) => edit(id, { trashed })} />
        </EditorBoundary>
      </section> : active.length ? <div className="empty"><h1>No open tabs</h1></div> : <div className="empty">
        <FilePlus2 size={36} strokeWidth={1.4} />
        <h1>No pages yet</h1>
        <button disabled={busy} onClick={() => add()}><Plus size={17} /> New page</button>
      </div>}
      {mobile && current && <div className="mobile-editor-bar" ref={setEditorBar} />}
    </main>
    {modal && <Dialog key={modal} title={modal} close={() => setModal(null)} drawer={modal === 'Sidebar'}>
      {modal === 'Sidebar' && navigation}
      {(modal === 'New tab' || modal === 'Search') && <PagePicker pages={active} tabs={mobile ? undefined : tabs.ids} moving={false}
        select={(p, separate) => p && navigate(p.id, modal === 'New tab' || separate)} />}
      {modal === 'New tab' && <button className="dialog-row create-page" disabled={busy} onClick={() => add()}>
        <FilePlus2 size={17} /> New page
      </button>}
      {modal === 'Choose an icon' && current && <IconPicker choose={icon => {
        edit(current.id, { icon }, true)
        setModal(null)
      }} />}
      {modal === 'Move page' && current && <PagePicker moving
        pages={active.filter(p => p !== current && !ancestors(p, byId).includes(current))}
        select={p => {
          edit(current.id, { parentId: p?.id ?? null }, true)
          setModal(null)
        }} />}
      {modal === 'Trash' && <Trash pages={visible.filter(p => p.trashed)} busy={busy}
        restore={page => {
          edit(page.id, { trashed: false }, true)
          navigate(page.id)
        }}
        remove={id => {
          setModal(null)
          void remove(id)
        }} />}
    </Dialog>}
  </div>
}
