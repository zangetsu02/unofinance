import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Account, Transfer, Txn } from '#shared/personal-types'
import App from '~/app.vue'

const CHK = '0190c000-0000-7000-8000-000000000001'
const SAV = '0190c000-0000-7000-8000-000000000002'
const T1 = '0190c000-0000-7000-8000-000000000011'
const T2 = '0190c000-0000-7000-8000-000000000012'

const accounts: Account[] = [
  { id: CHK, name: 'Conto Fineco', kind: 'checking', openingCents: 0, balanceCents: 0, allocatedCents: 0, availableCents: 0, overAllocated: false },
  { id: SAV, name: 'Deposito Arancio', kind: 'deposit', openingCents: 0, balanceCents: 0, allocatedCents: 0, availableCents: 0, overAllocated: false }
]
const txn = (id: string, accountId: string, bookedOn: string, amountCents: number, description: string): Txn => ({
  id, accountId, bookedOn, amountCents, description, note: '', categoryId: null, categorySource: null, origin: 'csv',
  importId: null, billId: null, transfer: null, createdAt: '2026-12-01T00:00:00Z'
})
let store: Transfer[] = []
const seed = () => [
  { id: T1, kind: 'transfer', status: 'pending', generated: false, out: txn('a', CHK, '2026-12-01', -50000, 'BONIFICO A DEPOSITO'), in: txn('b', SAV, '2026-12-03', 50000, 'BONIFICO DA FINECO') },
  { id: T2, kind: 'transfer', status: 'pending', generated: false, out: txn('c', CHK, '2026-12-10', -2000, 'RIMBORSO CENA'), in: txn('d', SAV, '2026-12-10', 2000, 'GIROCONTO') }
] satisfies Transfer[]

const sent: { method: string, path: string, body: unknown }[] = []
type Ev = { method: string, path: string, web?: { request?: Request } }
registerEndpoint('/api/me', () => ({ id: 'u', email: 'me@uno.it', name: 'Me' }))
registerEndpoint('/api/projects', () => [])
registerEndpoint('/api/accounts', () => accounts)
registerEndpoint('/api/transfers', (e: Ev) => store.filter(x => x.status === new URL(e.path, 'http://x').searchParams.get('status')))
for (const id of [T1, T2]) {
  registerEndpoint(`/api/transfers/${id}`, async (e: Ev) => {
    const body = e.method === 'DELETE' ? null : await e.web!.request!.json() as Partial<Transfer>
    sent.push({ method: e.method, path: `/api/transfers/${id}`, body })
    store = e.method === 'DELETE' ? store.filter(x => x.id !== id) : store.map(x => (x.id === id ? { ...x, ...body } : x))
    return null
  })
}

const plain = (s: string | null | undefined) => s?.replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim()
const section = (heading: string) => [...document.querySelectorAll<HTMLElement>('main section')].find(s => plain(s.querySelector('h2')?.textContent) === heading)!
const row = (root: HTMLElement, text: string) => [...root.querySelectorAll<HTMLElement>('li')].find(r => r.textContent?.includes(text))
const button = (label: string, root: ParentNode) => [...root.querySelectorAll<HTMLButtonElement>('button')].find(b => plain(b.textContent) === label)!
const press = (key: string) => document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))

async function mount() {
  const w = await mountSuspended(App, { route: '/personal/transfers', attachTo: document.body })
  await vi.waitFor(() => expect(row(section('Da confermare'), 'BONIFICO A DEPOSITO')).toBeTruthy())
  return w
}

beforeEach(() => {
  sent.length = 0
  store = seed()
})
afterEach(() => (document.body.innerHTML = ''))

describe('transfers page', () => {
  it('explains what lands here, once, when there are no transfers at all', async () => {
    store = []
    const w = await mountSuspended(App, { route: '/personal/transfers', attachTo: document.body })
    await vi.waitFor(() => expect(plain(document.querySelector('main')!.textContent)).toContain('Nessun giroconto.'))
    expect(document.querySelectorAll('main section')).toHaveLength(0)
    expect(document.querySelector('main a[href="/personal/import"]')).toBeTruthy()
    w.unmount()
  })

  it('shows a pending pair with both sides, the date gap and a warn status', async () => {
    const w = await mount()
    const r = row(section('Da confermare'), 'BONIFICO A DEPOSITO')!
    expect(plain(r.textContent)).toContain('Conto Fineco')
    expect(plain(r.textContent)).toContain('Deposito Arancio')
    expect(plain(r.textContent)).toContain('2 giorni di distanza')
    expect(plain(r.querySelector('.text-warn')?.textContent)).toBe('In attesa')
    w.unmount()
  })

  it('confirms the highlighted pair with Enter and moves it to the confirmed list', async () => {
    const w = await mount()
    press('j')
    press('Enter')
    await vi.waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]).toEqual({ method: 'PATCH', path: `/api/transfers/${T1}`, body: { status: 'confirmed', kind: 'transfer' } })
    await vi.waitFor(() => expect(row(section('Confermati'), 'BONIFICO A DEPOSITO')).toBeTruthy())
    expect(row(section('Da confermare'), 'BONIFICO A DEPOSITO')).toBeUndefined()
    w.unmount()
  })

  it('sends the kind chosen on the row when confirming', async () => {
    const w = await mount()
    const r = row(section('Da confermare'), 'RIMBORSO CENA')!
    button('Pagamento carta', r).click()
    await vi.waitFor(() => expect(r.querySelector('[data-checked]')?.textContent).toContain('Pagamento carta'))
    button('Conferma', r).click()
    await vi.waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]!.body).toEqual({ status: 'confirmed', kind: 'card_payment' })
    w.unmount()
  })

  it('rejects with the button only and removes the pair', async () => {
    const w = await mount()
    button('Rifiuta', row(section('Da confermare'), 'RIMBORSO CENA')!).click()
    await vi.waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]).toEqual({ method: 'PATCH', path: `/api/transfers/${T2}`, body: { status: 'rejected' } })
    await vi.waitFor(() => expect(row(section('Da confermare'), 'RIMBORSO CENA')).toBeUndefined())
    expect(section('Confermati').textContent).not.toContain('RIMBORSO CENA')
    w.unmount()
  })
})
