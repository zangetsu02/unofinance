import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { createError } from 'h3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Account, Category, Txn } from '#shared/personal-types'
import App from '~/app.vue'

const CHK = '0190c000-0000-7000-8000-000000000001'
const CASH = '0190c000-0000-7000-8000-000000000002'
const SPESA = '0190c000-0000-7000-8000-000000000010'
const CASA = '0190c000-0000-7000-8000-000000000011'
const BOLLETTE = '0190c000-0000-7000-8000-000000000012'
const STIPENDIO = '0190c000-0000-7000-8000-000000000013'
const ESS = '0190c000-0000-7000-8000-000000000020'
const BAR = '0190c000-0000-7000-8000-000000000021'
const PAY = '0190c000-0000-7000-8000-000000000022'
const ATM = '0190c000-0000-7000-8000-000000000023'

const accounts: Account[] = [
  { id: CHK, name: 'Conto Fineco', kind: 'checking', openingCents: 0, balanceCents: 100000, allocatedCents: 0, availableCents: 100000, overAllocated: false },
  { id: CASH, name: 'Contanti', kind: 'cash', openingCents: 0, balanceCents: 5000, allocatedCents: 0, availableCents: 5000, overAllocated: false }
]
const categories: Category[] = [
  { id: SPESA, parentId: null, name: 'Spesa', kind: 'expense', color: 'slate', icon: 'tag' },
  { id: CASA, parentId: null, name: 'Casa', kind: 'expense', color: 'slate', icon: 'tag' },
  { id: BOLLETTE, parentId: CASA, name: 'Bollette', kind: 'expense', color: 'slate', icon: 'tag' },
  { id: STIPENDIO, parentId: null, name: 'Stipendio', kind: 'income', color: 'slate', icon: 'tag' }
]
const txn = (id: string, bookedOn: string, amountCents: number, description: string, extra: Partial<Txn> = {}): Txn => ({
  id, accountId: CHK, bookedOn, amountCents, description, note: '', categoryId: null, categorySource: null, origin: 'csv',
  importId: null, billId: null, transfer: null, createdAt: `${bookedOn}T10:00:00Z`, ...extra
})
const txns = (): Txn[] => [
  txn(ESS, '2026-12-20', -6430, 'ESSELUNGA ANCONA 1234'),
  txn(BAR, '2026-12-20', -320, 'Bar Duomo', { categoryId: SPESA, categorySource: 'manual' }),
  txn(PAY, '2026-12-18', 250000, 'Stipendio dicembre', { categoryId: STIPENDIO, categorySource: 'rule' }),
  txn(ATM, '2026-12-15', -5000, 'Prelievo ATM', { transfer: { id: 'tr', kind: 'transfer', status: 'confirmed' } })
]

const sent: { method: string, path: string, body: unknown }[] = []
type Ev = { method: string, path: string, web?: { request?: Request } }
const record = async (e: Ev, get: () => unknown, reply: unknown = null) => {
  if (e.method === 'GET') return get()
  sent.push({ method: e.method, path: e.path.replace(/^\/_/, '').split('?')[0]!, body: await e.web!.request!.json() })
  return reply
}

registerEndpoint('/api/me', () => ({ id: 'u', email: 'me@uno.it', name: 'Me' }))
registerEndpoint('/api/projects', () => [])
registerEndpoint('/api/accounts', () => accounts)
registerEndpoint('/api/categories', () => categories)
// A search for "nessuno" or a month with nothing in it lists no movements.
registerEndpoint('/api/transactions', (e: Ev) => (/q=nessuno|month=2026-01/.test(e.path) ? [] : record(e, txns, txns()[0])))
registerEndpoint('/api/transactions/bulk', (e: Ev) => record(e, () => null, { updated: 2 }))
registerEndpoint(`/api/transactions/${ESS}`, (e: Ev) => record(e, () => null, txns()[0]))
registerEndpoint('/api/rules', (e: Ev) => record(e, () => [], {}))
let failApply = 0
registerEndpoint('/api/rules/apply', async (e: Ev) => {
  const res = await record(e, () => null, { updated: 1 })
  if (failApply-- > 0) throw createError({ statusCode: 500 })
  return res
})

const plain = (s: string | null | undefined) => s?.replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim()
const press = (key: string) => document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
const row = (text: string) => [...document.querySelectorAll<HTMLElement>('main tbody tr')].find(r => r.textContent?.includes(text))!
const dialog = () => document.querySelector<HTMLElement>('[role="dialog"][data-open]')
const option = (label: string) => [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(o => plain(o.textContent) === label)!
const button = (label: string, root: ParentNode = document) =>
  [...root.querySelectorAll<HTMLButtonElement>('button')].find(b => plain(b.textContent) === label)!
const type = async (input: HTMLInputElement, value: string) => {
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flushPromises()
}
async function keys(...ks: string[]) {
  for (const k of ks) {
    press(k)
    await flushPromises()
  }
}

async function mount() {
  useState('uf-today').value = '2026-12-27'
  const w = await mountSuspended(App, { route: '/personal/transactions', attachTo: document.body })
  await vi.waitFor(() => expect(row('Prelievo ATM')).toBeTruthy())
  return w
}

beforeEach(() => (sent.length = 0))
afterEach(() => (document.body.innerHTML = ''))

describe('movements page', () => {
  it('tells an empty month from a search with no match, with the way out of each', async () => {
    useState('uf-today').value = '2026-12-27'
    const w = await mountSuspended(App, { route: '/personal/transactions?q=nessuno', attachTo: document.body })
    await vi.waitFor(() => expect(button('Azzera i filtri')).toBeTruthy())
    expect(plain(document.querySelector('main')!.textContent)).toContain('Nessun movimento con questi filtri.')
    w.unmount()
    document.body.innerHTML = ''
    const w2 = await mountSuspended(App, { route: '/personal/transactions?month=2026-01', attachTo: document.body })
    await vi.waitFor(() => expect(plain(document.querySelector('main')!.textContent)).toContain('Nessun movimento a gennaio 2026'))
    expect(document.querySelector('main a[href="/personal/import"]')).toBeTruthy()
    w2.unmount()
  })

  it('sums income and spending without confirmed transfers, and categorizes a row from its badge', async () => {
    const w = await mount()
    expect([...document.querySelectorAll('main dl dd')].map(d => plain(d.textContent))).toEqual(['4', '2.500,00 €', '-67,50 €'])
    document.querySelector<HTMLButtonElement>('[aria-label="Cambia categoria di ESSELUNGA ANCONA 1234"]')!.click()
    await vi.waitFor(() => expect(option('Spesa')).toBeTruthy())
    option('Spesa').click()
    await vi.waitFor(() => expect(sent[0]).toEqual({ method: 'PATCH', path: `/api/transactions/${ESS}`, body: { categoryId: SPESA } }))
    w.unmount()
  })

  it('groups rows by day with a long date heading and the day total', async () => {
    const w = await mount()
    // Each heading holds the date and the row count, then the day total.
    const headings = [...document.querySelectorAll('main tbody th')].map(h => [...h.firstElementChild!.children].map(c => plain(c.textContent)))
    expect(headings).toEqual([['20 dicembre 2026 · 2 movimenti', '-67,50 €'], ['18 dicembre 2026 · 1 movimento', '2.500,00 €'], ['15 dicembre 2026 · 1 movimento', '-50,00 €']])
    expect(plain(row('ESSELUNGA').textContent)).toContain('Da categorizzare')
    expect(plain(row('Bar Duomo').textContent)).toContain('Spesa')
    w.unmount()
  })

  it('categorizes two selected rows with one bulk request', async () => {
    const w = await mount()
    await keys('j', 'x', 'j', 'x', 'l')
    await vi.waitFor(() => expect(option('Spesa')).toBeTruthy())
    option('Spesa').click()
    await vi.waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]).toEqual({ method: 'PATCH', path: '/api/transactions/bulk', body: { ids: [ESS, BAR], categoryId: SPESA } })
    w.unmount()
  })

  it('offers a rule after a single manual categorization and posts it', async () => {
    const w = await mount()
    await keys('j', 'l')
    await vi.waitFor(() => expect(option('Casa › Bollette')).toBeTruthy())
    option('Casa › Bollette').click()
    await vi.waitFor(() => expect(sent[0]).toEqual({ method: 'PATCH', path: `/api/transactions/${ESS}`, body: { categoryId: BOLLETTE } }))
    await vi.waitFor(() => expect(plain(document.querySelector('[data-slot="toast"]')?.textContent)).toContain('«ESSELUNGA ANCONA» in Casa › Bollette'))
    button('Crea regola').click()
    await vi.waitFor(() => expect(sent.map(s => s.path)).toEqual([`/api/transactions/${ESS}`, '/api/rules', '/api/rules/apply']))
    expect(sent[1]!.body).toEqual({ pattern: 'ESSELUNGA ANCONA', direction: 'out', categoryId: BOLLETTE })
    w.unmount()
  })

  it('retries only the apply when it fails after the rule was created', async () => {
    failApply = 1
    const w = await mount()
    await keys('j', 'l')
    await vi.waitFor(() => expect(option('Casa › Bollette')).toBeTruthy())
    option('Casa › Bollette').click()
    await vi.waitFor(() => expect(document.querySelector('[data-slot="toast"]')).toBeTruthy())
    button('Crea regola').click()
    await vi.waitFor(() => expect(button('Riprova')).toBeTruthy())
    button('Riprova').click()
    await vi.waitFor(() => expect(sent.map(s => s.path)).toEqual([`/api/transactions/${ESS}`, '/api/rules', '/api/rules/apply', '/api/rules/apply']))
    w.unmount()
  })

  it('marks a confirmed transfer and ignores l on it', async () => {
    const w = await mount()
    expect(plain(row('Prelievo ATM').textContent)).toContain('Giroconto')
    await keys('j', 'j', 'j', 'j')
    expect(row('Prelievo ATM').hasAttribute('data-highlighted')).toBe(true)
    await keys('l')
    expect(dialog()).toBeNull()
    w.unmount()
  })

  it('creates a manual outflow with a negative amount', async () => {
    const w = await mount()
    await keys('c')
    await vi.waitFor(() => expect(dialog()).toBeTruthy())
    button('Uscita', dialog()!).click()
    await type(dialog()!.querySelector<HTMLInputElement>('[name="amountCents"]')!, '12,50')
    await type(dialog()!.querySelector<HTMLInputElement>('[name="description"]')!, 'Caffè')
    button('Crea', dialog()!).click()
    await vi.waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]).toEqual({ method: 'POST', path: '/api/transactions', body: { accountId: CHK, bookedOn: '2026-12-27', amountCents: -1250, description: 'Caffè', note: '' } })
    w.unmount()
  })
})
