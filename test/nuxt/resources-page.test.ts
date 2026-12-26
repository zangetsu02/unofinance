import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Resource } from '#shared/types'
import App from '~/app.vue'

const P = '0190a000-0000-7000-8000-000000000001'
const VPS = '0190a000-0000-7000-8000-000000000002'
const DOMAIN = '0190a000-0000-7000-8000-000000000003'
const base = `/api/projects/${P}/resources`

const fixture = (): Resource[] => [
  { id: VPS, projectId: P, kind: 'vps', name: 'VPS Hostinger', provider: 'Hostinger', deactivatedOn: null, payments: [{ id: 'p1', resourceId: VPS, amountCents: 24000, paidOn: '2026-03-15', months: 24 }] },
  // Paid 2025-12-09 for 12 months: due 2026-12-09, ten days after "today".
  { id: DOMAIN, projectId: P, kind: 'domain', name: 'bar-centrale.it', provider: 'Aruba', deactivatedOn: null, payments: [{ id: 'p2', resourceId: DOMAIN, amountCents: 1500, paidOn: '2025-12-09', months: 12 }] }
]
const sent: { method: string, path: string, body: unknown }[] = []
type Ev = { method: string, path: string, web?: { request?: Request } }
const record = async (e: Ev, reply: unknown) => {
  if (e.method === 'GET') return fixture()
  sent.push({ method: e.method, path: e.path.replace(/^\/_/, ''), body: e.method === 'DELETE' ? null : await e.web!.request!.json() })
  return reply
}

registerEndpoint('/api/me', () => ({ id: 'u', email: 'me@uno.it', name: 'Me' }))
registerEndpoint('/api/projects', () => [{ id: P, name: 'Con Marco' }])
registerEndpoint(`/api/projects/${P}`, () => ({ id: P, name: 'Con Marco', createdAt: '2026-01-01' }))
registerEndpoint(base, (e: Ev) => record(e, fixture()[0]))
registerEndpoint(`${base}/${VPS}`, (e: Ev) => record(e, fixture()[0]))
registerEndpoint(`${base}/${VPS}/payments`, (e: Ev) => record(e, fixture()[0]!.payments[0]))
registerEndpoint(`${base}/${VPS}/payments/p1`, (e: Ev) => record(e, null))

const plain = (s: string | null | undefined) => s?.replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim()
const row = (name: string) => [...document.querySelectorAll<HTMLElement>('tbody tr')].find(r => r.textContent?.includes(name))!
const button = (label: string, root: ParentNode = document) =>
  [...root.querySelectorAll<HTMLButtonElement>('button')].find(b => plain(b.textContent) === label || b.getAttribute('aria-label') === label)!
const dialog = () => document.querySelector<HTMLElement>('[role="dialog"][data-open]')
const field = (label: string) => {
  const l = [...dialog()!.querySelectorAll('label')].find(l => plain(l.textContent) === label)!
  return document.getElementById(l.getAttribute('for')!) as HTMLInputElement
}
const type = async (input: HTMLInputElement, value: string) => {
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flushPromises()
}
const press = (key: string) => document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))

async function mountPage() {
  useState('uf-today').value = '2026-11-29'
  const w = await mountSuspended(App, { route: `/p/${P}/resources`, attachTo: document.body })
  await vi.waitFor(() => expect(row('VPS Hostinger')).toBeTruthy())
  return w
}

beforeEach(() => (sent.length = 0))
afterEach(() => (document.body.innerHTML = ''))

describe('resources page', () => {
  it('shows the monthly cost and a soon renewal in text', async () => {
    const w = await mountPage()
    expect(plain(row('VPS Hostinger').textContent)).toContain('10,00 €')
    expect(plain(row('bar-centrale.it').textContent)).toContain('In scadenza')
    expect(plain(row('VPS Hostinger').textContent)).not.toContain('In scadenza')
    w.unmount()
  })

  it('renews with the last amount and months prefilled, and presets set the months', async () => {
    const w = await mountPage()
    button('Rinnova', row('VPS Hostinger')).click()
    await vi.waitFor(() => expect(dialog()).toBeTruthy())
    expect(plain(field('Importo').value)).toBe('240,00 €')
    expect(field('Mesi coperti').value).toBe('24')
    expect(field('Data').value).toBe('2026-11-29')
    button('12 mesi', dialog()!).click()
    await flushPromises()
    expect(field('Mesi coperti').value).toBe('12')
    button('Registra pagamento', dialog()!).click()
    await vi.waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]).toMatchObject({ method: 'POST', path: `${base}/${VPS}/payments`, body: { amountCents: 24000, paidOn: '2026-11-29', months: 12 } })
    w.unmount()
  })

  it('deactivates with today as the default date', async () => {
    const w = await mountPage()
    button('Disattiva', row('VPS Hostinger')).click()
    await vi.waitFor(() => expect(dialog()).toBeTruthy())
    expect(field('Data di disattivazione').value).toBe('2026-11-29')
    button('Disattiva', dialog()!).click()
    await vi.waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]).toMatchObject({ method: 'PATCH', path: `${base}/${VPS}`, body: { kind: 'vps', name: 'VPS Hostinger', provider: 'Hostinger', deactivatedOn: '2026-11-29' } })
    w.unmount()
  })

  it('creates a resource with its first payment from the c key', async () => {
    const w = await mountPage()
    press('c')
    await vi.waitFor(() => expect(dialog()).toBeTruthy())
    await type(field('Nome'), 'Storage R2')
    await type(field('Importo'), '2')
    button('1 mese', dialog()!).click()
    await flushPromises()
    button('Crea', dialog()!).click()
    await vi.waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]).toMatchObject({ method: 'POST', path: base, body: { kind: 'vps', name: 'Storage R2', provider: '', firstPayment: { amountCents: 200, paidOn: '2026-11-29', months: 1 } } })
    w.unmount()
  })

  it('refuses months out of range without posting', async () => {
    const w = await mountPage()
    button('Rinnova', row('VPS Hostinger')).click()
    await vi.waitFor(() => expect(dialog()).toBeTruthy())
    await type(field('Mesi coperti'), '121')
    button('Registra pagamento', dialog()!).click()
    await flushPromises()
    expect(plain(dialog()!.textContent)).toContain('da 1 a 120')
    expect(sent).toHaveLength(0)
    w.unmount()
  })
  it('deletes a payment from the history after confirming, with the page keys paused meanwhile', async () => {
    const w = await mountPage()
    button('Storico pagamenti di VPS Hostinger').click()
    await vi.waitFor(() => expect(document.body.textContent).toContain('fino al 15/03/28'))
    button('Elimina il pagamento del 15/03/26').click()
    await vi.waitFor(() => expect(document.querySelector('[role="alertdialog"][data-open]')).toBeTruthy())
    press('c')
    await flushPromises()
    expect(dialog()).toBeNull()
    button('Elimina', document.querySelector('[role="alertdialog"]')!).click()
    await vi.waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]).toMatchObject({ method: 'DELETE', path: `${base}/${VPS}/payments/p1` })
    w.unmount()
  })
})
