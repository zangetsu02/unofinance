import { rmSync } from 'node:fs'
import { $fetch, fetch, setup } from '@nuxt/test-utils/e2e'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { env, login, seedDir } from './helpers'
import type { Project } from '../../shared/types'

const { dir, url } = await seedDir()

const now = new Date()
const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
const plain = (s: string) => s.replace(/&nbsp;|[\u00a0\u202f]/g, ' ')

describe('projects list', async () => {
  await setup({ env: env(url) })
  afterAll(() => rmSync(dir, { recursive: true, force: true }))
  let cookie = ''
  beforeAll(async () => { cookie = await login() }) // sign-in is rate limited

  it('lists projects with margins, renames and deletes, and / falls back to /personal', async () => {
    const headers = { cookie }
    const post = <T>(path: string, body: unknown) => $fetch<T>(path, { method: 'POST', headers, body })
    const alpha = await post<Project>('/api/projects', { name: 'Alpha' })
    const beta = await post<Project>('/api/projects', { name: 'Beta' })
    await post(`/api/projects/${alpha.id}/clients`, { name: 'Acme', feeCents: 10000, feeStartOn: `${ym}-01` })
    const a = await post<{ id: string }>(`/api/projects/${alpha.id}/resources`, { kind: 'vps', name: 'VPS', provider: 'Hetzner' })
    await post(`/api/projects/${alpha.id}/resources/${a.id}/payments`, { amountCents: 1200, paidOn: `${ym}-01`, months: 12 })
    const b = await post<{ id: string }>(`/api/projects/${beta.id}/resources`, { kind: 'domain', name: 'beta.it', provider: 'Aruba' })
    await post(`/api/projects/${beta.id}/resources/${b.id}/payments`, { amountCents: 500, paidOn: `${ym}-01`, months: 1 })

    const html = plain(await $fetch<string>('/projects', { headers }))
    expect(html).toContain('Alpha')
    expect(html).toContain('Beta')
    expect(html).toMatch(/99<span class="text-muted">,00<\/span> €/)
    expect(html).toMatch(/-5<span class="text-muted">,00<\/span> €/)

    expect((await fetch(`/api/projects/${beta.id}`, { method: 'PATCH', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Gamma' }) })).status).toBe(200)
    expect((await $fetch<Project[]>('/api/projects', { headers })).map(p => p.name)).toEqual(['Alpha', 'Gamma'])

    const withLast = { cookie: `${cookie}; uf-last-context=${encodeURIComponent(`/p/${alpha.id}`)}` }
    const before = await fetch('/', { headers: withLast, redirect: 'manual' })
    expect(before.headers.get('location')).toBe(`/p/${alpha.id}`)
    expect((await fetch(`/api/projects/${alpha.id}`, { method: 'DELETE', headers })).status).toBe(204)
    const after = await fetch('/', { headers: withLast, redirect: 'manual' })
    expect(after.headers.get('location')).toBe('/personal')
    expect((await $fetch<{ project: Project }[]>('/api/projects/overview', { headers })).map(o => o.project.name)).toEqual(['Gamma'])
  })
})
