import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, test } from 'node:test'
import { and, eq } from 'drizzle-orm'
import { db } from '../src/db/index.ts'
import { users } from '../src/db/schema.ts'

async function request(method, path, status, token, body) {
  const response = await fetch('http://127.0.0.1:5173/api' + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: 'Bearer ' + token }),
    },
    body: JSON.stringify(body),
  })
  assert.equal(response.status, status, method + ' ' + path)
  if (status !== 204) return response.json()
}

async function account(t) {
  const email = 'motion-test-' + randomUUID() + '@example.com'
  const password = randomUUID()
  const { user, token } = await request('POST', '/auth/signup', 201, null, { email, password })
  t.after(() => db.delete(users).where(and(eq(users.id, user.id), eq(users.email, email))))
  assert.deepEqual(user, { id: user.id, email })
  return { email, password, token, user }
}

after(() => db.$client.end())

test('signup, case-insensitive login and session revocation', async t => {
  await request('POST', '/auth/signup', 400, null, { email: 'bad', password: 'short' })
  const { email, password, user, token } = await account(t)
  const [stored] = await db.select().from(users).where(eq(users.id, user.id))
  assert.match(stored.passwordHash, /^\$argon2id\$/)
  await request('POST', '/auth/signup', 409, null, { email: email.toUpperCase(), password })
  await request('POST', '/auth/login', 401, null, { email, password: randomUUID() })
  const login = await request('POST', '/auth/login', 200, null, { email: email.toUpperCase(), password })
  assert.notEqual(login.token, token)
  assert.deepEqual(await request('GET', '/auth/me', 200, login.token), user)
  await request('POST', '/auth/logout', 204, login.token)
  await request('GET', '/pages', 401, login.token)
  await request('GET', '/auth/me', 200, token)
})

test('pages are private to their owner', async t => {
  await request('GET', '/pages', 401)
  const a = await account(t)
  const b = await account(t)
  const page = await request('POST', '/pages', 201, a.token, { title: 'Private' })
  const mine = await request('GET', '/pages', 200, a.token)
  const theirs = await request('GET', '/pages', 200, b.token)
  assert.ok(mine.some(p => p.id === page.id))
  assert.ok(!theirs.some(p => p.id === page.id))
})
