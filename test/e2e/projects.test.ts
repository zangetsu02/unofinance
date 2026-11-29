import { rmSync } from 'node:fs'
import { $fetch, fetch, setup } from '@nuxt/test-utils/e2e'
import { afterAll, describe, expect, it } from 'vitest'
import { env, login, seedDir } from './helpers'
import { v7 as uuidv7 } from 'uuid'

const { dir, url, foreignId } = await seedDir({ foreignProject: true })

describe('projects', async () => {
  await setup({ env: env(url) })
  afterAll(() => rmSync(dir, { recursive: true, force: true }))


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

  it('renders the 404 page for unknown, foreign and malformed project pages', async () => {
    const headers = { cookie: await login() }
    for (const id of [uuidv7(), foreignId, 'not-a-uuid']) {
      expect((await fetch(`/p/${id}`, { headers })).status).toBe(404)
    }
  })
})
