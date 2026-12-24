import { useEffect, useRef, useState } from 'react'
import { api, ApiError } from './api'
import { filterSubpages } from './pageBlocks'
import type { Content } from './Editor'

export type Page = {
  id: string
  parentId: string | null
  title: string
  content: Content
  icon: string | null
  cover: boolean
  favorite: boolean
  trashed: boolean
  revision: number
}
export type Changes = Partial<Omit<Page, 'id' | 'revision'>>

export function pageName(page: Page) {
  return page.title.trim() || 'Untitled'
}

export function ancestors(page: Page, byId: Map<string, Page>) {
  const path: Page[] = []
  let parent = page.parentId && byId.get(page.parentId)
  while (parent) {
    path.unshift(parent)
    parent = parent.parentId && byId.get(parent.parentId)
  }
  return path
}

function message(error: unknown) {
  return error instanceof ApiError ? error.message : 'Connection lost. Check your network and try again.'
}

export function usePages() {
  const [pages, setPages] = useState<Page[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [conflictId, setConflictId] = useState<string | null>(null)
  const revisions = useRef(new Map<string, number>())
  const pending = useRef(new Map<string, Changes>())
  const timer = useRef<number | undefined>(undefined)
  const inFlight = useRef<Promise<boolean> | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    api<Page[]>('/pages', { signal: controller.signal }).then(data => {
      for (const page of data) revisions.current.set(page.id, page.revision)
      setPages(data)
      setLoading(false)
    }).catch(err => {
      if (!controller.signal.aborted) setError(message(err))
    })
    return () => controller.abort()
  }, [])

  // Drain one write at a time. New keystrokes go into the next patch, so a
  // slow response never replaces newer local text or writes to another page.
  async function drain() {
    for (const [id, changes] of pending.current) {
      pending.current.delete(id)
      try {
        const saved = await api<Page>('/pages/' + id, {
          method: 'PATCH',
          body: JSON.stringify({ ...changes, revision: revisions.current.get(id) }),
        })
        revisions.current.set(id, saved.revision)
      } catch (err) {
        pending.current.set(id, { ...changes, ...pending.current.get(id) })
        if (err instanceof ApiError && (err.status === 409 || err.status === 404)) {
          setConflictId(id)
        }
        setSaveError(message(err))
        return false
      }
    }
    setSaving(false)
    return true
  }

  function flush() {
    clearTimeout(timer.current)
    if (!inFlight.current) {
      setConflictId(null)
      setSaveError('')
      inFlight.current = drain().finally(() => { inFlight.current = null })
    }
    return inFlight.current
  }

  function edit(id: string, changes: Changes, immediate = false) {
    setPages(current => current.map(p => p.id === id ? { ...p, ...changes } : p))
    pending.current.set(id, { ...pending.current.get(id), ...changes })
    setSaving(true)
    clearTimeout(timer.current)
    if (immediate) void flush()
    else timer.current = window.setTimeout(flush, 450)
  }

  useEffect(() => {
    function beforeUnload(event: BeforeUnloadEvent) {
      if (pending.current.size || inFlight.current) {
        event.preventDefault()
        event.returnValue = true
      }
    }
    function onVisibilityChange() {
      if (document.hidden && pending.current.size) void flush()
    }
    window.addEventListener('beforeunload', beforeUnload)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      clearTimeout(timer.current)
      window.removeEventListener('beforeunload', beforeUnload)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [])

  async function create(parentId: string | null, source?: Page) {
    setBusy(true)
    setError('')
    try {
      const copy = source && {
        title: (pageName(source) + ' (copy)').slice(0, 200),
        content: filterSubpages(source.content, () => false), cover: source.cover, icon: source.icon,
      }
      const created = await api<Page>('/pages', {
        method: 'POST', body: JSON.stringify({ parentId, ...copy }),
      })
      revisions.current.set(created.id, created.revision)
      setPages(current => [created, ...current])
      return created
    } catch (err) {
      setError(message(err))
    } finally {
      setBusy(false)
    }
  }

  // Preserve the local document as a new top-level page. Reload the original
  // revision only after all other edits (including any made meanwhile) are safe.
  async function saveCopy() {
    const source = pages.find(page => page.id === conflictId)
    if (!source) return
    const draft = pending.current.get(source.id)
    const copy = await create(null, source)
    if (!copy || pending.current.get(source.id) !== draft) return
    pending.current.delete(source.id)
    if (await flush()) {
      history.replaceState(null, '', '#' + copy.id)
      location.reload()
    }
  }

  async function remove(id: string) {
    setBusy(true)
    setError('')
    try {
      if (!await flush()) return
      await api('/pages/' + id, { method: 'DELETE' })
      setPages(current => {
        const byId = new Map(current.map(p => [p.id, p]))
        return current.filter(p => p.id !== id && !ancestors(p, byId).some(parent => parent.id === id))
      })
    } catch (err) {
      setError(message(err))
    } finally {
      setBusy(false)
    }
  }

  const conflict = pages.find(page => page.id === conflictId)
  return { pages, loading, busy, saving, error, saveError, conflict, saveCopy, create, edit, flush, remove, setError }
}
