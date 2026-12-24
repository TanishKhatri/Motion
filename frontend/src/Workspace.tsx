import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Check, ChevronRight, Copy, Ellipsis, FilePlus2, FolderInput, Menu, PanelLeftOpen, Plus, Star, Trash2, X,
} from 'lucide-react'
import type { User } from './api'
import { Dialog, IconPicker, PagePicker, Trash } from './Dialogs'
import Navigation, { PageLabel } from './Navigation'
import { ancestors, pageName, usePages, type Changes, type Page } from './usePages'
import './Workspace.css'

const Editor = lazy(() => import('./Editor'))
type Modal = 'Search' | 'Trash' | 'Choose an icon' | 'Move page' | 'Sidebar'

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
  const [selected, setSelected] = useState(location.hash.slice(1))
  const [collapsed, setCollapsed] = useState(false)
  const [modal, setModal] = useState<Modal | null>(null)
  const actions = useRef<HTMLDivElement>(null)
  const byId = new Map(pages.map(p => [p.id, p]))
  const visible = pages.filter(p => !ancestors(p, byId).some(parent => parent.trashed))
  const active = visible.filter(p => !p.trashed)
  const current = active.find(p => p.id === selected) ?? active.find(p => !p.parentId)
  const currentId = current?.id
  const trail = current ? ancestors(current, byId) : []
  const children = active.filter(p => p.parentId === current?.id)

  useEffect(() => {
    function navigateBack() {
      setSelected(location.hash.slice(1))
      setModal(null)
    }
    function shortcuts(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !window.getSelection()?.toString()) {
        e.preventDefault()
        setModal('Search')
      }
    }
    window.addEventListener('hashchange', navigateBack)
    window.addEventListener('keydown', shortcuts)
    return () => {
      window.removeEventListener('hashchange', navigateBack)
      window.removeEventListener('keydown', shortcuts)
    }
  }, [])

  useEffect(() => {
    if (!loading && currentId !== location.hash.slice(1)) {
      history.replaceState(null, '', currentId ? '#' + currentId : '/')
    }
  }, [loading, currentId])

  function navigate(id: string) {
    setModal(null)
    setSelected(id)
    if (id !== location.hash.slice(1)) history.pushState(null, '', '#' + id)
    if (saving && !saveError) void flush()
  }

  async function add(parentId: string | null = null, source?: Page) {
    if (busy) return
    setModal(null)
    const page = await create(parentId, source)
    if (page) navigate(page.id)
  }

  function updatePage(page: Page, changes: Changes) {
    edit(page.id, changes, true)
    if (changes.trashed && (page === current || trail.includes(page))) setSelected(page.parentId ?? '')
  }

  const navigation = <Navigation user={user} pages={active} current={current} trail={trail} update={updatePage}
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
    {!collapsed && <aside>{navigation}</aside>}
    <main className="canvas">
      <header className="topbar">
        <button className="icon-btn mobile" title="Open navigation" onClick={() => setModal('Sidebar')}><Menu /></button>
        {collapsed && <button className="icon-btn desktop" title="Open sidebar" onClick={() => setCollapsed(false)}>
          <PanelLeftOpen /></button>}
        {current && <>
          <nav aria-label="Breadcrumb" className="crumbs">
            {trail.map(p => <span key={p.id}><button onClick={() => navigate(p.id)}>{pageName(p)}</button>
              <ChevronRight size={14} /></span>)}
            <PageLabel page={current} />
          </nav>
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
      {(error || saveError) && <div className="error-bar" role="alert">
        {error || (conflict ? '“' + pageName(conflict) + '” changed in another tab or was deleted.' : saveError)}
        {conflict && !error ? <button disabled={busy} onClick={saveCopy}>Save as copy</button>
          : saveError && !error ? <button onClick={flush}>Retry</button> :
          <button className="icon-btn" title="Dismiss" onClick={() => setError('')}><X /></button>}
      </div>}
      {current ? <section key={current.id} className="page-scroll" aria-label={pageName(current)}>
        <EditorBoundary>
          <Editor page={current} change={changes => edit(current.id, changes)}
            chooseIcon={() => setModal('Choose an icon')} addChild={() => add(current.id)} />
        </EditorBoundary>
        <div className="subpages">
          {children.map(child => <button key={child.id} onClick={() => navigate(child.id)}>
            <PageLabel page={child} />
          </button>)}
          <button className="add-subpage" disabled={busy} onClick={() => add(current.id)}>
            <Plus size={16} /> Add subpage
          </button>
        </div>
      </section> : <div className="empty">
        <FilePlus2 size={36} strokeWidth={1.4} />
        <h1>No pages yet</h1>
        <button disabled={busy} onClick={() => add()}><Plus size={17} /> New page</button>
      </div>}
    </main>
    {modal && <Dialog key={modal} title={modal} close={() => setModal(null)} drawer={modal === 'Sidebar'}>
      {modal === 'Sidebar' && navigation}
      {modal === 'Search' && <PagePicker pages={active} select={p => p && navigate(p.id)} moving={false} />}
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
