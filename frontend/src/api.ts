export type User = { id: string; email: string }
export const tokenKey = 'motion.token'

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem(tokenKey)
  const headers = new Headers(options.headers)
  if (options.body) headers.set('Content-Type', 'application/json')
  if (token) headers.set('Authorization', 'Bearer ' + token)
  const response = await fetch('/api' + path, { ...options, headers })
  if (response.status === 204) return undefined as T
  const data = await response.json().catch(() => null)
  if (!response.ok || !data) {
    if (response.status === 401 && token && localStorage.getItem(tokenKey) === token) {
      localStorage.removeItem(tokenKey)
      window.dispatchEvent(new Event('sessionexpired'))
    }
    throw new ApiError(data?.error ?? 'Could not connect to Motion. Please try again.', response.status)
  }
  return data
}
