import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, test } from 'node:test'
import { and, eq } from 'drizzle-orm'
import { db } from '../src/db/index.ts'
import { sessions, users } from '../src/db/schema.ts'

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
  await db.update(sessions).set({ expiresAt: new Date(0) }).where(eq(sessions.userId, user.id))
  await request('GET', '/auth/me', 401, token)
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

test('a subpage block can precede body text and a blank paragraph', async t => {
  const { token } = await account(t)
  const [parent] = await request('GET', '/pages', 200, token)
  const child = await request('POST', '/pages', 201, token, { parentId: parent.id })
  const link = { id: randomUUID(), type: 'subpage', props: { pageId: child.id }, children: [] }
  const paragraph = parent.content[0]
  const content = [link, paragraph, { ...paragraph, id: randomUUID(), content: [] }]
  const path = '/pages/' + parent.id
  for (const invalid of [{ ...link, props: { pageId: 'invalid' } }, { ...link, content: paragraph.content }]) {
    await request('PATCH', path, 400, token, { content: [invalid], revision: parent.revision })
  }
  await request('PATCH', path, 200, token, { content, revision: parent.revision })
  const pages = await request('GET', '/pages', 200, token)
  assert.deepEqual(pages.find(p => p.id === parent.id).content, content)
  assert.equal(pages.find(p => p.id === child.id).parentId, parent.id)
})

test('edits, nesting, conflicts, trash and permanent deletion respect page ownership', async t => {
  const a = await account(t)
  const b = await account(t)
  const [welcome] = await request('GET', '/pages', 200, a.token)
  const path = '/pages/' + welcome.id
  const child = await request('POST', '/pages', 201, a.token, { parentId: welcome.id })
  const patch = { title: 'Plan', content: welcome.content, revision: welcome.revision, favorite: true }
  await request('POST', '/pages', 400, b.token, { parentId: welcome.id })
  await request('POST', '/pages', 400, a.token, { ownerId: b.user.id })
  await request('PATCH', path, 404, b.token, patch)
  await request('PATCH', path, 400, a.token, { ...patch, parentId: child.id })
  await request('PATCH', '/pages/' + welcome.id.toUpperCase(), 400, a.token, { ...patch, parentId: welcome.id })
  await request('PATCH', path, 400, a.token, { ...patch, content: [{ type: 'invalid' }] })
  const unsafe = structuredClone(welcome.content)
  unsafe[0].content = [{ type: 'link', href: 'javascript:alert(1)', content: unsafe[0].content }]
  await request('PATCH', path, 400, a.token, { ...patch, content: unsafe })
  const saved = await request('PATCH', path, 200, a.token, patch)
  assert.equal(saved.favorite, true)
  assert.equal(saved.title, 'Plan')
  assert.deepEqual(saved.content, patch.content)
  await request('PATCH', path, 409, a.token, patch)
  await request('DELETE', path, 404, a.token)
  const trash = await request('PATCH', path, 200, a.token, { revision: saved.revision, trashed: true })
  await request('POST', '/pages', 400, a.token, { parentId: trash.id })
  const active = await request('PATCH', path, 200, a.token, { revision: trash.revision, trashed: false })
  assert.equal(active.trashed, false)
  await request('PATCH', path, 200, a.token, { revision: active.revision, trashed: true })
  await request('DELETE', path, 404, b.token)
  await request('DELETE', path, 204, a.token)
  assert.deepEqual(await request('GET', '/pages', 200, a.token), [])
})
