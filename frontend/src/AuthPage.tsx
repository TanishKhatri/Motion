import { useState, type SubmitEvent } from 'react'
import { ArrowRight, Eye, EyeOff } from 'lucide-react'
import { api, ApiError, tokenKey, type User } from './api'
import landscape from './assets/lakeside.webp'
import './AuthPage.css'

export default function AuthPage({ onLogin }: { onLogin: (user: User) => void }) {
  const signup = location.pathname === '/signup'
  const action = signup ? 'Create account' : 'Log in'
  const path = signup ? '/auth/signup' : '/auth/login'
  const [visible, setVisible] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const form = new FormData(event.currentTarget)
    setError('')
    setPending(true)
    try {
      const { token, user } = await api<{ token: string; user: User }>(path, {
        method: 'POST', body: JSON.stringify(Object.fromEntries(form)),
      })
      localStorage.setItem(tokenKey, token)
      history.replaceState(null, '', '/')
      onLogin(user)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not connect to Motion. Check your connection and try again.')
      setPending(false)
    }
  }

  return (
    <main className="auth">
      <title>{action} · Motion</title>
      <div className="brand"><img src="/favicon.svg" alt="" width="34" height="34" />Motion</div>
      <form className="auth-form" action={'/api' + path} method="post" onSubmit={submit}>
        <h1>{signup ? 'Create your account' : 'Welcome back'}</h1>
        <p>{signup ? 'Get started with your Motion workspace.' : 'Log in to your Motion workspace.'}</p>

        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="username" spellCheck={false}
          placeholder="you@example.com" required maxLength={254} readOnly={pending} />
        <label htmlFor="password">Password</label>
        <div className="password">
          <input id="password" name="password" type={visible ? 'text' : 'password'}
            autoComplete={signup ? 'new-password' : 'current-password'} maxLength={256}
            minLength={signup ? 8 : undefined} required readOnly={pending}
            placeholder={signup ? 'At least 8 characters' : 'Enter your password'} />
          <button type="button" aria-label={visible ? 'Hide password' : 'Show password'}
            onClick={() => setVisible(!visible)}>
            {visible ? <EyeOff size={19} /> : <Eye size={19} />}
          </button>
        </div>
        {error && <div role="alert">{error}</div>}
        <button className="primary" disabled={pending}>
          {pending ? (signup ? 'Creating account…' : 'Logging in…') : action}
          {!pending && <ArrowRight size={18} />}
        </button>
        <p className="switch-auth">
          {signup ? 'Already have an account? ' : 'Don’t have an account? '}
          <a href={signup ? '/login' : '/signup'}>{signup ? 'Log in' : 'Sign up'}</a>
        </p>
      </form>
      <img className="landscape" src={landscape} width="2172" height="724" alt="" />
    </main>
  )
}
