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
// A second user's project, inserted directly (createUser allows only one user).
await seed.insert(user).values({ id: 'other', name: 'Other', email: 'other@uno.it' })
const foreignId = uuidv7()
await seed.insert(projects).values({ id: foreignId, userId: 'other', name: 'Altrui' })
await closeDB(seed)

describe('projects', async () => {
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

  it('requires a session', async () => {
    expect((await fetch('/api/projects')).status).toBe(401)
  })

  it('creates and lists only own projects, 404s the rest, 400s blank names', async () => {
    const headers = { cookie: await login() }
    const created = await $fetch<{ id: string, name: string }>('/api/projects', { method: 'POST', headers, body: { name: '  Con Marco ' } })
    expect(created.name).toBe('Con Marco')

    const list = await $fetch<{ id: string, name: string, createdAt: string }[]>('/api/projects', { headers })
    expect(list.map(p => p.name)).toEqual(['Con Marco'])
    expect(new Date(list[0]!.createdAt).toISOString()).toBe(list[0]!.createdAt)
    await $fetch('/api/projects', { method: 'POST', headers, body: { name: 'Secondo' } })
    expect((await $fetch<{ name: string }[]>('/api/projects', { headers })).map(p => p.name)).toEqual(['Con Marco', 'Secondo'])
    expect((await fetch(`/api/projects/${foreignId}`, { headers })).status).toBe(404)
    expect((await $fetch<{ id: string }>(`/api/projects/${created.id}`, { headers })).id).toBe(created.id)

    expect((await fetch(`/api/projects/${uuidv7()}`, { headers })).status).toBe(404)
    expect((await fetch('/api/projects/not-a-uuid', { headers })).status).toBe(404)
    const bad = await fetch('/api/projects', { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ name: '  ' }) })
    expect(bad.status).toBe(400)
  })
})
