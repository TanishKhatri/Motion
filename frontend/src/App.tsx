import { useEffect, useState } from 'react'
import { api, tokenKey, type User } from './api'
import AuthPage from './AuthPage'
import Workspace from './Workspace'

export default function App() {
  const [user, setUser] = useState<User | null>(null)
  const [checking, setChecking] = useState(() => !!localStorage.getItem(tokenKey))
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    function reset() {
      setUser(null)
      setChecking(false)
      setError('')
      history.replaceState(null, '', '/login')
    }
    function sync(event: StorageEvent) {
      if (event.key === tokenKey || !event.key) location.reload()
    }
    window.addEventListener('sessionexpired', reset)
    window.addEventListener('storage', sync)
    if (localStorage.getItem(tokenKey)) {
      api<User>('/auth/me', { signal: controller.signal }).then(account => {
        setUser(account)
        setChecking(false)
      }).catch(() => {
        if (!controller.signal.aborted && localStorage.getItem(tokenKey)) {
          setError('Could not load your workspace.')
        }
      })
    }
    return () => {
      controller.abort()
      window.removeEventListener('sessionexpired', reset)
      window.removeEventListener('storage', sync)
    }
  }, [])

  async function logout() {
    try {
      await api('/auth/logout', { method: 'POST' })
      localStorage.removeItem(tokenKey)
      window.dispatchEvent(new Event('sessionexpired'))
    } catch {
      if (localStorage.getItem(tokenKey)) setError('Could not log out. Please try again.')
    }
  }

  if (checking) return (
    <main className="centered">
      {error ? <p role="alert">{error} <button onClick={() => location.reload()}>Retry</button></p>
        : <p role="status">Opening your workspace…</p>}
    </main>
  )
  if (!user) return <AuthPage onLogin={setUser} />
  return <>
    {error && <p role="alert">{error}</p>}
    <Workspace user={user} logout={logout} />
  </>
}
