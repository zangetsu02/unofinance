import { rmSync } from 'node:fs'
import { $fetch, fetch, setup } from '@nuxt/test-utils/e2e'
import { afterAll, describe, expect, it } from 'vitest'
import { env, login, seedDir } from './helpers'
import { v7 as uuidv7 } from 'uuid'

const { dir, url, foreignId } = await seedDir({ foreignProject: true })

describe('dashboards', async () => {
  await setup({ env: env(url) })
  afterAll(() => rmSync(dir, { recursive: true, force: true }))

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
