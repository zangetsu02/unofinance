import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '~/app.vue'
import type { Client } from '#shared/types'

const clients: Client[] = [
  { id: 'c1', projectId: 'p1', name: 'Bar Centrale', offer: 'landing + dominio', oneOffCents: 40000, oneOffOn: '2026-02-10', feeCents: 2000, feeStartOn: '2026-03-01', feeEndOn: null },
  { id: 'c2', projectId: 'p1', name: 'Pasticceria Neri', offer: 'landing', oneOffCents: null, oneOffOn: null, feeCents: 1500, feeStartOn: '2025-01-01', feeEndOn: '2026-05-31' }
]
const state = { years: [] as (string | undefined)[], posts: [] as unknown[] }

registerEndpoint('/api/me', () => ({ id: 'u', email: 'me@uno.it', name: 'Me' }))
registerEndpoint('/api/projects', () => [{ id: 'p1', name: 'Con Marco' }])
registerEndpoint('/api/projects/p1', () => ({ id: 'p1', name: 'Con Marco', createdAt: '2026-11-01' }))
registerEndpoint('/api/dashboards/project:p1', () => [])
registerEndpoint('/api/projects/p1/clients', async (event: { method: string, web?: { request?: Request } }) => {
  if (event.method !== 'POST') return clients
  const body = await event.web!.request!.json()
  state.posts.push(body)
  return { ...body, id: 'c3', projectId: 'p1' }
})
registerEndpoint('/api/projects/p1/summary', (event: { path: string }) => {
  const year = new URL(event.path, 'http://x').searchParams.get('year') ?? undefined
  state.years.push(year)
  const y = Number(year ?? 2026)
  const rows = y === 2026
    ? [{ clientId: 'c1', name: 'Bar Centrale', oneOffCents: 40000, feesCents: 20000, activeMonths: 10, totalCents: 60000 }, { clientId: 'c2', name: 'Pasticceria Neri', oneOffCents: 0, feesCents: 7500, activeMonths: 5, totalCents: 7500 }]
    : [{ clientId: 'c2', name: 'Pasticceria Neri', oneOffCents: 0, feesCents: 18000, activeMonths: 12, totalCents: 18000 }]
  const revenueCents = rows.reduce((s, r) => s + r.totalCents, 0)
  return { today: '2026-11-29', month: { month: '2026-11', revenueCents: 2000, costCents: 0, marginCents: 2000 }, year: { year: y, clients: rows, revenueCents, costCents: 0, marginCents: revenueCents }, renewals: [] }
})

beforeEach(() => Object.assign(state, { years: [], posts: [] }))

const plain = (s: string | null | undefined) => s?.replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim()
const press = (key: string) => document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
const rows = () => [...document.querySelectorAll('tbody tr')].map(r => plain(r.textContent))
const dialog = () => document.querySelector('[role="dialog"][data-open]') as HTMLElement | null
const field = (name: string) => dialog()!.querySelector(`[name="${name}"]`) as HTMLInputElement
function type(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  el.value = value
  el.dispatchEvent(new Event('input', { bubbles: true }))
}
// A DateInput takes a pasted ISO date into any of its segments.
function pasteDate(label: string, iso: string) {
  const group = [...dialog()!.querySelectorAll('[role="group"]')].find(g => g.getAttribute('aria-labelledby') && document.getElementById(g.getAttribute('aria-labelledby')!)?.textContent?.includes(label))!
  const segment = group.querySelector('input') as HTMLInputElement
  const event = new Event('paste', { bubbles: true, cancelable: true }) as Event & { clipboardData: unknown }
  event.clipboardData = { getData: () => iso }
  segment.dispatchEvent(event)
}
async function openPage() {
  const w = await mountSuspended(App, { route: '/p/p1/clients', attachTo: document.body })
  await vi.waitFor(() => expect(document.querySelectorAll('tbody tr')).toHaveLength(2))
  return w
}

describe('clients page', () => {
  it('remembers the project as the last context', async () => {
    const w = await openPage()
    expect(document.cookie).toContain(`uf-last-context=${encodeURIComponent('/p/p1')}`)
    w.unmount()
  })

  it('lists clients with their year total and the project total', async () => {
    const w = await openPage()
    expect(rows()[0]).toContain('Bar Centrale')
    expect(rows()[0]).toContain('400,00 €')
    expect(rows()[0]).toContain('600,00 €')
    expect(rows()[0]).toContain('attivo')
    expect(rows()[1]).toContain('terminato')
    expect(plain(document.querySelector('tfoot')!.textContent)).toContain('675,00 €')
    w.unmount()
  })

  it('refetches the summary for another year', async () => {
    const w = await openPage()
    const button = [...document.querySelectorAll('button')].find(b => b.textContent?.trim() === '2025')!
    button.click()
    await vi.waitFor(() => expect(state.years).toContain('2025'))
    await vi.waitFor(() => expect(plain(document.querySelector('tfoot')!.textContent)).toContain('180,00 €'))
    w.unmount()
  })

  it('opens the dialog with c and posts parsed cents and dates', async () => {
    const w = await openPage()
    press('c')
    await vi.waitFor(() => expect(dialog()).toBeTruthy())
    type(field('name'), '  Officina Rossi ')
    type(field('feeCents'), '40,50')
    pasteDate('Inizio canone', '2026-04-20')
    await flushPromises()
    ;(dialog()!.querySelector('button[type=submit]') as HTMLButtonElement).click()
    await vi.waitFor(() => expect(state.posts).toHaveLength(1))
    expect(state.posts[0]).toEqual({ name: 'Officina Rossi', offer: '', oneOffCents: null, oneOffOn: null, feeCents: 4050, feeStartOn: '2026-04-20', feeEndOn: null })
    await vi.waitFor(() => expect(dialog()).toBeNull())
    w.unmount()
  })

  it('warns when the fee ends before it starts and does not post', async () => {
    const w = await openPage()
    press('c')
    await vi.waitFor(() => expect(dialog()).toBeTruthy())
    type(field('name'), 'Officina Rossi')
    type(field('feeCents'), '40')
    pasteDate('Inizio canone', '2026-04-20')
    pasteDate('Fine canone', '2026-03-01')
    await flushPromises()
    ;(dialog()!.querySelector('button[type=submit]') as HTMLButtonElement).click()
    await vi.waitFor(() => expect(dialog()!.querySelector('[role="alert"]')?.textContent).toContain('non può precedere'))
    expect(state.posts).toHaveLength(0)
    w.unmount()
  })

  it('j then Enter opens the first client for edit', async () => {
    const w = await openPage()
    press('j')
    await flushPromises()
    expect(document.querySelector('tbody tr[data-highlighted]')?.textContent).toContain('Bar Centrale')
    press('Enter')
    await vi.waitFor(() => expect(dialog()).toBeTruthy())
    expect(field('name').value).toBe('Bar Centrale')
    expect(dialog()!.textContent).toContain('Modifica cliente')
    w.unmount()
  })
})
