import { and, desc, eq } from 'drizzle-orm'
import { Router } from 'express'
import { z } from 'zod'
import { db } from './db/index.js'
import { pages } from './db/schema.js'
import { pageChanges, pageFields } from './document.js'

export const pageRoutes = Router()

const ownedPage = (ownerId: string, id: string) => and(eq(pages.ownerId, ownerId), eq(pages.id, id))

// Lock the owner's tree during moves so concurrent requests cannot introduce a cycle.
async function validParent(tx: Pick<typeof db, 'select'>,
  ownerId: string, parentId: string, movingId?: string) {
  const rows = await tx.select({ id: pages.id, parentId: pages.parentId, trashed: pages.trashed })
    .from(pages).where(eq(pages.ownerId, ownerId)).orderBy(pages.id).for('update')
  const byId = new Map(rows.map(row => [row.id, row]))
  let id: string | null = parentId
  while (id) {
    const parent = byId.get(id)
    if (!parent || parent.trashed || id === movingId) return false
    id = parent.parentId
  }
  return true
}

pageRoutes.get('/', async (_req, res) => {
  res.json(await db.select().from(pages).where(eq(pages.ownerId, res.locals.user.id))
    .orderBy(desc(pages.createdAt)))
})

pageRoutes.post('/', async (req, res) => {
  const input = pageFields.safeParse(req.body)
  if (!input.success) {
    res.status(400).json({ error: 'Invalid page. Titles can have up to 200 characters.' })
    return
  }
  const ownerId = res.locals.user.id
  const page = await db.transaction(async tx => {
    const { parentId } = input.data
    if (parentId && !await validParent(tx, ownerId, parentId)) return
    const [created] = await tx.insert(pages).values({ ownerId, title: '', ...input.data }).returning()
    return created
  })
  if (!page) {
    res.status(400).json({ error: 'Choose an available parent page.' })
    return
  }
  res.status(201).json(page)
})

pageRoutes.param('id', (_req, res, next, id) => {
  if (z.uuid().safeParse(id).success) next()
  else res.status(400).json({ error: 'Invalid page ID.' })
})

pageRoutes.patch('/:id', async (req, res) => {
  const input = pageChanges.safeParse(req.body)
  if (!input.success) {
    res.status(400).json({ error: 'Invalid page data. Check the title, blocks and links.' })
    return
  }
  const { revision, ...changes } = input.data
  // UUID comparisons in PostgreSQL are case-insensitive. Match that in the tree check.
  const id = req.params.id.toLowerCase()
  const ownerId = res.locals.user.id
  const target = ownedPage(ownerId, id)
  const result = await db.transaction(async tx => {
    if (changes.parentId && !await validParent(tx, ownerId, changes.parentId, id)) {
      return { status: 400, data: { error: 'Choose a parent outside this page and its subpages.' } }
    }
    const [updated] = await tx.update(pages).set({ ...changes, revision: revision + 1, updatedAt: new Date() })
      .where(and(target, eq(pages.revision, revision))).returning()
    if (updated) return { status: 200, data: updated }
    const [existing] = await tx.select({ id: pages.id }).from(pages).where(target)
    return existing
      ? { status: 409, data: { error: 'This page changed in another tab. Copy your edits before reloading.' } }
      : { status: 404, data: { error: 'Page not found.' } }
  })
  res.status(result.status).json(result.data)
})

pageRoutes.delete('/:id', async (req, res) => {
  const [deleted] = await db.delete(pages)
    .where(and(ownedPage(res.locals.user.id, req.params.id), eq(pages.trashed, true)))
    .returning({ id: pages.id })
  if (!deleted) {
    res.status(404).json({ error: 'Page not found in trash.' })
    return
  }
  res.sendStatus(204)
})
