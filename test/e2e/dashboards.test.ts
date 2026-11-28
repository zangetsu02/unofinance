import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { $fetch, fetch, setup } from '@nuxt/test-utils/e2e'
import { afterAll, describe, expect, it } from 'vitest'
import { v7 as uuidv7 } from 'uuid'
import { closeDB, createDB, migrateDB } from '../../server/utils/db'
import { createUser } from '../../server/utils/auth'
import { projects, user } from '../../server/database/schema'

const dir = mkdtempSync(join(tmpdir(), 'unofinance-e2e-'))
const url = `pglite:${dir}`
const seed = createDB(url)
await migrateDB(seed)
await createUser(seed, 'me@uno.it', 'pw-long-enough', 'Me')
await seed.insert(user).values({ id: 'other', name: 'Other', email: 'other@uno.it' })
const foreignId = uuidv7()
await seed.insert(projects).values({ id: foreignId, userId: 'other', name: 'Altrui' })
await closeDB(seed)

describe('dashboards', async () => {
  await setup({ env: { NUXT_DATABASE_URL: url, NUXT_BETTER_AUTH_SECRET: 'e2e-secret-that-is-at-least-32-chars-long' } })
  afterAll(() => rmSync(dir, { recursive: true, force: true }))

  const login = async () => {
    const res = await fetch('/api/auth/sign-in/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'me@uno.it', password: 'pw-long-enough' })
    })
    return res.headers.getSetCookie().map(c => c.split(';')[0]).join('; ')
  }
  const put = (headers: Record<string, string>, context: string, body: unknown) =>
    fetch(`/api/dashboards/${encodeURIComponent(context)}`, { method: 'PUT', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify(body) })

  it('requires a session', async () => {
    expect((await fetch('/api/dashboards/personal')).status).toBe(401)
  })

  it('round-trips a layout per context and keeps contexts independent', async () => {
    const headers = { cookie: await login() }
    const project = await $fetch<{ id: string }>('/api/projects', { method: 'POST', headers, body: { name: 'P' } })
    const ctx = `project:${project.id}`
    const get = (c: string) => $fetch<{ id: string, visible: boolean }[]>(`/api/dashboards/${encodeURIComponent(c)}`, { headers })

    expect((await get('personal')).every(w => w.visible)).toBe(true)
    expect((await put(headers, 'personal', [{ id: 'trend-6m', visible: false }, { id: 'account-balances', visible: true }])).status).toBe(204)
    const personal = await get('personal')
    expect(personal.slice(0, 2)).toEqual([{ id: 'trend-6m', visible: false }, { id: 'account-balances', visible: true }])
    expect(personal).toHaveLength(6)
    expect((await get(ctx)).every(w => w.visible)).toBe(true)

    expect((await put(headers, ctx, [{ id: 'resources', visible: false }])).status).toBe(204)
    expect((await put(headers, ctx, [{ id: 'renewals', visible: false }])).status).toBe(204)
    expect((await get(ctx))[0]).toEqual({ id: 'renewals', visible: false })
  })

  it('rejects bad layouts and contexts', async () => {
    const headers = { cookie: await login() }
    expect((await put(headers, 'personal', [{ id: 'nope', visible: true }])).status).toBe(400)
    expect((await put(headers, 'personal', [{ id: 'resources', visible: true }])).status).toBe(400)
    expect((await put(headers, 'personal', [{ id: 'trend-6m', visible: true }, { id: 'trend-6m', visible: true }])).status).toBe(400)
    expect((await put(headers, 'personal', { id: 'trend-6m' })).status).toBe(400)
    expect((await fetch('/api/dashboards/whatever', { headers })).status).toBe(400)
  })

  it('404s unknown and foreign projects', async () => {
    const headers = { cookie: await login() }
    expect((await fetch(`/api/dashboards/${encodeURIComponent(`project:${uuidv7()}`)}`, { headers })).status).toBe(404)
    expect((await fetch(`/api/dashboards/${encodeURIComponent(`project:${foreignId}`)}`, { headers })).status).toBe(404)
    expect((await put(headers, `project:${foreignId}`, [])).status).toBe(404)
  })
})
