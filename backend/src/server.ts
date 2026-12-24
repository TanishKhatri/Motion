import express, { type ErrorRequestHandler } from 'express'
import { auth, requireUser } from './auth.js'
import { pageRoutes } from './pages.js'

const app = express()
app.disable('x-powered-by')
app.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' })
})

app.use('/api/auth', express.json(), auth)
app.use('/api/pages', requireUser, express.json({ limit: '2mb' }), pageRoutes)

const handleError: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error.status >= 400 && error.status < 500) {
    res.status(error.status).json({ error: error.status === 413 ? 'Page exceeds the 2 MB limit.' : 'Invalid request body.' })
    return
  }
  console.error('Request failed', error.cause?.code ?? error.code ?? error.name)
  res.status(500).json({ error: 'Could not reach your workspace. Please try again.' })
}
app.use(handleError)

app.listen(3000, '127.0.0.1', () => console.log('Motion API at http://127.0.0.1:3000'))
