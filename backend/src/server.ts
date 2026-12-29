import { fileURLToPath } from 'node:url'
import express, { type ErrorRequestHandler } from 'express'
import { auth, requireUser } from './auth.js'
import { pageRoutes } from './pages.js'

const app = express()
const onRender = process.env.RENDER === 'true'
if (onRender) app.set('trust proxy', 1)
app.disable('x-powered-by')
app.use('/api', (_req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' })
})

app.use('/api/auth', express.json(), auth)
app.use('/api/pages', requireUser, express.json({ limit: '2mb' }), pageRoutes)
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Route not found.' })
})

if (process.env.NODE_ENV === 'production') {
  const frontendPath = fileURLToPath(new URL('../../frontend/dist/', import.meta.url))
  app.use(express.static(frontendPath))
  app.get('/{*splat}', (_req, res) => {
    res.sendFile('index.html', { root: frontendPath })
  })
}

const handleError: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error.status >= 400 && error.status < 500) {
    res.status(error.status).json({ error: error.status === 413 ? 'Page exceeds the 2 MB limit.' : 'Invalid request body.' })
    return
  }
  console.error('Request failed', error.cause?.code ?? error.code ?? error.name)
  res.status(500).json({ error: 'Could not reach your workspace. Please try again.' })
}
app.use(handleError)

const port = Number(process.env.PORT ?? 3000)
const host = onRender ? '0.0.0.0' : '127.0.0.1'
app.listen(port, host, () => console.log(`Motion listening on ${host}:${port}`))
