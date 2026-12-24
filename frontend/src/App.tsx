import { useEffect, useState, type SubmitEvent } from 'react'
import './App.css'

type Page = { id: string; title: string }

export default function App() {
  const [pages, setPages] = useState<Page[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const response = await fetch('/api/pages', { signal: controller.signal })
        if (!response.ok) throw new Error()
        setPages(await response.json())
      } catch {
        if (!controller.signal.aborted) setError('Could not load pages. Check the API and refresh.')
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    void load()
    return () => controller.abort()
  }, [])

  async function createPage(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const title = new FormData(form).get('title')
    setSaving(true)
    setError('')
    try {
      const response = await fetch('/api/pages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title }),
      })
      if (!response.ok) throw new Error()
      const page: Page = await response.json()
      setPages(previous => [page, ...previous])
      form.reset()
    } catch {
      setError('Could not save this page. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <main>
      <header><strong>M</strong> Motion</header>
      <h1>My pages</h1>
      <form onSubmit={createPage} action="/api/pages" method="post">
        <input aria-label="Page title" name="title" placeholder="Page title"
          required pattern=".*\S.*" maxLength={200} readOnly={saving} />
        <button disabled={loading || saving}>{saving ? 'Saving…' : '+ New page'}</button>
      </form>
      {error && <p role="alert">{error}</p>}
      {loading ? <p role="status">Loading pages…</p> :
        !error && pages.length === 0 && <p>Give your first page a title to get started.</p>}
      <ul>{pages.map(page => <li key={page.id}>{page.title}</li>)}</ul>
    </main>
  )
}
