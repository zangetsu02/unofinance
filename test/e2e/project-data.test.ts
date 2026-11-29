import { rmSync } from 'node:fs'
import { $fetch, fetch, setup } from '@nuxt/test-utils/e2e'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { v7 as uuidv7 } from 'uuid'
import { env, login, seedDir } from './helpers'
import { closeDB, createDB } from '../../server/utils/db'
import { clients, resourcePayments, resources } from '../../server/database/schema'
import type { Client, Project, ProjectSummary, Resource, ResourcePayment } from '../../shared/types'

const { dir, url, foreignId, foreignClientId, foreignResourceId, foreignPaymentId } = await seedDir({ foreignProject: true })

const now = new Date()
const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`

describe('project data', async () => {
  // Registered before setup() so it runs after the server has released the single-process PGlite dir.
  afterAll(async () => {
    const db = createDB(url)
    try {
      expect((await db.select().from(clients).where(eq(clients.id, foreignClientId)))[0]).toMatchObject({ name: 'Loro', feeCents: 1000, projectId: foreignId })
      expect((await db.select().from(resources).where(eq(resources.id, foreignResourceId)))[0]).toMatchObject({ name: 'Loro VPS', kind: 'vps' })
      expect((await db.select().from(resourcePayments).where(eq(resourcePayments.id, foreignPaymentId)))[0]).toMatchObject({ amountCents: 1200, months: 12 })
    } finally {
      await closeDB(db)
      rmSync(dir, { recursive: true, force: true })
    }
  })
  await setup({ env: env(url) })
  let cookie = ''
  beforeAll(async () => { cookie = await login() }) // sign-in is rate limited

  const send = async (path: string, method: string, headers: Record<string, string>, body?: unknown) =>
    fetch(path, { method, headers: { ...headers, 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) })

  it('requires a session', async () => {
    expect((await fetch(`/api/projects/${foreignId}/clients`)).status).toBe(401)
  })

  it('manages clients and feeds the summary', async () => {
    const headers = { cookie }
    const p = await $fetch<Project>('/api/projects', { method: 'POST', headers, body: { name: 'Mio' } })
    const base = `/api/projects/${p.id}`
    const body = { name: 'Acme', feeCents: 10000, feeStartOn: `${ym}-01` }

    const bad = await send(`${base}/clients`, 'POST', headers, { name: 'X', feeCents: 5 })
    expect(bad.status).toBe(400)
    expect(await $fetch<Client[]>(`${base}/clients`, { headers })).toEqual([])

    const res = await send(`${base}/clients`, 'POST', headers, body)
    expect(res.status).toBe(201)
    const c = await res.json() as Client
    expect((await $fetch<Client[]>(`${base}/clients`, { headers })).map(x => x.id)).toEqual([c.id])
    expect((await $fetch<ProjectSummary>(`${base}/summary`, { headers })).month.revenueCents).toBe(10000)

    const patched = await send(`${base}/clients/${c.id}`, 'PATCH', headers, { ...body, feeEndOn: `${ym}-01`, feeStartOn: '2000-01-01' })
    expect(patched.status).toBe(200)
    const gone = await send(`${base}/clients/${c.id}`, 'PATCH', headers, { ...body, feeStartOn: '2000-01-01', feeEndOn: '2000-02-01' })
    expect((await gone.json() as Client).feeEndOn).toBe('2000-02-01')
    expect((await $fetch<ProjectSummary>(`${base}/summary`, { headers })).month.revenueCents).toBe(0)

    expect((await fetch(`${base}/summary?year=1999`, { headers })).status).toBe(400)
    expect((await $fetch<ProjectSummary>(`${base}/summary?year=2000`, { headers })).year.year).toBe(2000)
  })

  it('manages resources, payments and renewals', async () => {
    const headers = { cookie }
    const p = await $fetch<Project>('/api/projects', { method: 'POST', headers, body: { name: 'Infra' } })
    const base = `/api/projects/${p.id}`

    expect((await send(`${base}/resources`, 'POST', headers, { kind: 'server', name: 'x' })).status).toBe(400)
    expect((await send(`${base}/resources`, 'POST', headers, { kind: 'vps', name: 'x', firstPayment: { amountCents: 1, paidOn: `${ym}-01`, months: 0 } })).status).toBe(400)
    expect(await $fetch<Resource[]>(`${base}/resources`, { headers })).toEqual([])
    const res = await send(`${base}/resources`, 'POST', headers, { kind: 'vps', name: 'VPS', firstPayment: { amountCents: 24000, paidOn: `${ym}-01`, months: 24 } })
    expect(res.status).toBe(201)
    const r = await res.json() as Resource
    expect(r.payments).toHaveLength(1)
    const s = await $fetch<ProjectSummary>(`${base}/summary`, { headers })
    expect(s.month.costCents).toBe(1000)
    const due = s.renewals[0]!.dueOn

    const pay = await send(`${base}/resources/${r.id}/payments`, 'POST', headers, { amountCents: 24000, paidOn: `${ym}-01`, months: 12 })
    expect(pay.status).toBe(201)
    const pm = await pay.json() as ResourcePayment
    expect((await $fetch<ProjectSummary>(`${base}/summary`, { headers })).renewals[0]!.dueOn).toBe(due)
    expect((await send(`${base}/resources/${r.id}/payments`, 'POST', headers, { amountCents: 1, paidOn: `${ym}-01`, months: 0 })).status).toBe(400)
    expect((await send(`${base}/resources/${r.id}/payments/${pm.id}`, 'DELETE', headers)).status).toBe(204)
    expect((await $fetch<Resource[]>(`${base}/resources`, { headers }))[0]!.payments).toHaveLength(1)

    const later = await send(`${base}/resources/${r.id}/payments`, 'POST', headers, { amountCents: 100, paidOn: `${ym}-01`, months: 120 })
    expect(later.status).toBe(201)
    expect((await $fetch<ProjectSummary>(`${base}/summary`, { headers })).renewals[0]!.dueOn > due).toBe(true)

    const patched = await send(`${base}/resources/${r.id}`, 'PATCH', headers, { kind: 'domain', name: 'Dom' })
    expect((await patched.json() as Resource).payments).toHaveLength(2)

    const ov = await $fetch<{ project: Project, nextRenewal: unknown }[]>('/api/projects/overview', { headers })
    expect(ov.map(o => o.project.name)).toEqual(['Infra', 'Mio'])
    expect(ov[0]!.nextRenewal).not.toBeNull()

    expect((await send(`${base}/resources/${r.id}`, 'DELETE', headers)).status).toBe(204)
    expect(await $fetch<Resource[]>(`${base}/resources`, { headers })).toEqual([])
  })

  it('404s ids from another project or user and leaves their rows alone', async () => {
    const headers = { cookie }
    const mine = await $fetch<Project>('/api/projects', { method: 'POST', headers, body: { name: 'Own' } })
    const base = `/api/projects/${mine.id}`
    const c = await (await send(`${base}/clients`, 'POST', headers, { name: 'Mine' })).json() as Client
    const r = await (await send(`${base}/resources`, 'POST', headers, { kind: 'vps', name: 'Mine' })).json() as Resource
    const cBody = { name: 'Hacked' }
    const rBody = { kind: 'vps', name: 'Hacked' }
    const pBody = { amountCents: 1, paidOn: '2026-01-01', months: 1 }
    const f = `/api/projects/${foreignId}`

    for (const [path, method, b] of [
      [`${base}/clients/${foreignClientId}`, 'PATCH', cBody],
      [`${base}/clients/${foreignClientId}`, 'DELETE'],
      [`${base}/resources/${foreignResourceId}`, 'PATCH', rBody],
      [`${base}/resources/${foreignResourceId}`, 'DELETE'],
      [`${base}/resources/${foreignResourceId}/payments`, 'POST', pBody],
      [`${base}/resources/${foreignResourceId}/payments/${foreignPaymentId}`, 'DELETE'],
      [`${base}/resources/${r.id}/payments/${foreignPaymentId}`, 'DELETE'],
      [`${base}/clients/not-a-uuid`, 'DELETE'],
      [`${f}/clients`, 'GET'],
      [`${f}/clients`, 'POST', cBody],
      [`${f}/resources`, 'GET'],
      [`${f}/summary`, 'GET'],
      [`${f}/clients/${c.id}`, 'PATCH', cBody],
      [`${f}/clients/${c.id}`, 'DELETE'],
      [`${f}/resources/${r.id}/payments`, 'POST', pBody],
      [`${f}`, 'PATCH', { name: 'Hacked' }],
      [`${f}`, 'DELETE']
    ] as [string, string, unknown?][]) {
      expect((await send(path, method, headers, b)).status, `${method} ${path}`).toBe(404)
    }
    const overview = await $fetch<{ project: Project }[]>('/api/projects/overview', { headers })
    expect(overview.some(o => o.project.id === foreignId)).toBe(false)
  })

  it('renames and deletes a project with its dashboard', async () => {
    const headers = { cookie }
    const p = await $fetch<Project>('/api/projects', { method: 'POST', headers, body: { name: 'Temp' } })
    expect((await send(`/api/projects/${p.id}`, 'PATCH', headers, { name: ' ' })).status).toBe(400)
    expect((await (await send(`/api/projects/${p.id}`, 'PATCH', headers, { name: 'Nuovo' })).json() as Project).name).toBe('Nuovo')
    const layout = await $fetch<{ id: string, visible: boolean }[]>(`/api/dashboards/project:${p.id}`, { headers })
    await $fetch(`/api/dashboards/project:${p.id}`, { method: 'PUT', headers, body: layout })
    expect((await send(`/api/projects/${p.id}`, 'DELETE', headers)).status).toBe(204)
    expect((await fetch(`/api/projects/${p.id}`, { headers })).status).toBe(404)
    expect((await fetch(`/api/dashboards/project:${p.id}`, { headers })).status).toBe(404)
    expect((await send(`/api/projects/${uuidv7()}`, 'DELETE', headers)).status).toBe(404)
  })
})
