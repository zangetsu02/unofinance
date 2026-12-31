import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '~/app.vue'
import type { ProjectSummary } from '#shared/types'

const zero = { revenueCents: 0, costCents: 0, marginCents: 0 }
const summary: ProjectSummary = { today: '2026-12-27', month: { month: '2026-12', ...zero }, year: { year: 2026, clients: [], ...zero }, renewals: [] }
let resources: unknown[] = []

registerEndpoint('/api/me', () => ({ id: 'u', email: 'me@uno.it', name: 'Me' }))
registerEndpoint('/api/projects', () => [{ id: 'p1', name: 'Con Marco' }])
registerEndpoint('/api/projects/p1', () => ({ id: 'p1', name: 'Con Marco', createdAt: '2026-11-01' }))
registerEndpoint('/api/dashboards/project:p1', () => [])
registerEndpoint('/api/projects/p1/summary', () => summary)
registerEndpoint('/api/projects/p1/resources', () => resources)

const main = () => document.querySelector('main')?.textContent ?? ''
afterEach(() => (document.body.innerHTML = ''))

describe('project dashboard', () => {
  it('leads an empty project with the steps to clients and resources', async () => {
    resources = []
    const w = await mountSuspended(App, { route: '/p/p1', attachTo: document.body })
    await vi.waitFor(() => expect(main()).toContain('Iniziamo'))
    expect(document.querySelector('main a[href="/p/p1/clients"]')).toBeTruthy()
    expect(document.querySelector('main a[href="/p/p1/resources"]')).toBeTruthy()
    w.unmount()
  })

  it('drops the steps once the project has a resource', async () => {
    resources = [{ id: 'r1', projectId: 'p1', kind: 'vps', name: 'VPS', provider: 'Hetzner', payments: [] }]
    const w = await mountSuspended(App, { route: '/p/p1', attachTo: document.body })
    await vi.waitFor(() => expect(main()).toContain('Dashboard'))
    expect(main()).not.toContain('Iniziamo')
    w.unmount()
  })
})
