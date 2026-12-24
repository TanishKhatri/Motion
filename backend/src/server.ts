import express, { type ErrorRequestHandler } from 'express'
import { desc, eq } from 'drizzle-orm'
import { auth, requireUser } from './auth.js'
import { db } from './db/index.js'
import { pages } from './db/schema.js'

const app = express()
app.disable('x-powered-by')
app.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})
app.use(express.json())

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' })
})

app.use('/api/auth', auth)
app.use('/api/pages', requireUser)

app.get('/api/pages', async (_req, res) => {
  res.json(await db.select().from(pages)
    .where(eq(pages.ownerId, res.locals.user.id)).orderBy(desc(pages.createdAt)))
})

app.post('/api/pages', async (req, res) => {
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : ''
  if (!title || title.length > 200) {
    res.status(400).json({ error: 'Enter a title between 1 and 200 characters.' })
    return
  }
  const [page] = await db.insert(pages).values({ title, ownerId: res.locals.user.id }).returning()
  res.status(201).json(page)
})

const handleError: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error.status >= 400 && error.status < 500) {
    res.status(error.status).json({ error: 'Invalid request body.' })
    return
  }
  console.error('Request failed', error.cause?.code ?? error.code ?? error.name)
  res.status(500).json({ error: 'Could not reach your workspace. Please try again.' })
}
app.use(handleError)

app.listen(3000, '127.0.0.1', () => console.log('Motion API at http://127.0.0.1:3000'))
