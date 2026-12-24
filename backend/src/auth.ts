import { createHash, randomBytes } from 'node:crypto'
import { hash, verify } from '@node-rs/argon2'
import { and, eq, gt, lt } from 'drizzle-orm'
import { Router, type RequestHandler } from 'express'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { db } from './db/index.js'
import { pages, sessions, users } from './db/schema.js'
import { welcomePage } from './welcome.js'

const credentials = z.strictObject({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  password: z.string().min(8).max(256),
})
const limitAttempts = rateLimit({
  windowMs: 60_000,
  limit: 20,
  skipSuccessfulRequests: true,
  message: { error: 'Too many attempts. Please try again in a minute.' },
})
const digest = (token: string) => createHash('sha256').update(token).digest('hex')
const missingAccountHash = hash(randomBytes(32))

async function createSession(userId: string) {
  const token = randomBytes(32).toString('hex')
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
  await db.delete(sessions).where(and(eq(sessions.userId, userId), lt(sessions.expiresAt, new Date())))
  await db.insert(sessions).values({ tokenHash: digest(token), userId, expiresAt })
  return token
}

export const requireUser: RequestHandler = async (req, res, next) => {
  const token = /^Bearer ([a-f0-9]{64})$/i.exec(req.get('Authorization') ?? '')?.[1]
  if (token) {
    const tokenHash = digest(token)
    const [user] = await db.select({ id: users.id, email: users.email })
      .from(sessions).innerJoin(users, eq(users.id, sessions.userId))
      .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, new Date())))
    if (user) {
      res.locals.user = user
      res.locals.tokenHash = tokenHash
      next()
      return
    }
  }
  res.status(401).json({ error: 'Please log in to continue.' })
}

export const auth = Router()

auth.post('/signup', limitAttempts, async (req, res) => {
  const input = credentials.safeParse(req.body)
  if (!input.success) {
    res.status(400).json({ error: 'Use a valid email and a password of 8 to 256 characters.' })
    return
  }
  const { email, password } = input.data
  const passwordHash = await hash(password)
  const user = await db.transaction(async tx => {
    const [created] = await tx.insert(users).values({ email, passwordHash })
      .onConflictDoNothing().returning({ id: users.id, email: users.email })
    if (created) await tx.insert(pages).values(welcomePage(created.id))
    return created
  })
  if (!user) {
    res.status(409).json({ error: 'An account with this email already exists. Try logging in.' })
    return
  }
  res.status(201).json({ user, token: await createSession(user.id) })
})

auth.post('/login', limitAttempts, async (req, res) => {
  const input = credentials.safeParse(req.body)
  if (input.success) {
    const { email, password } = input.data
    const [user] = await db.select().from(users).where(eq(users.email, email))
    // Keep the password check on the missing-account path too.
    if (await verify(user?.passwordHash ?? await missingAccountHash, password) && user) {
      res.json({ user: { id: user.id, email }, token: await createSession(user.id) })
      return
    }
  }
  res.status(401).json({ error: 'The email or password is incorrect.' })
})

auth.get('/me', requireUser, (_req, res) => {
  res.json(res.locals.user)
})

auth.post('/logout', requireUser, async (_req, res) => {
  await db.delete(sessions).where(eq(sessions.tokenHash, res.locals.tokenHash))
  res.sendStatus(204)
})
