import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Category, MonthReport, Txn } from '#shared/personal-types'
import App from '~/app.vue'

const C_HOME = '0190b000-0000-7000-8000-000000000011'
const C_RENT = '0190b000-0000-7000-8000-000000000012'
const C_FOOD = '0190b000-0000-7000-8000-000000000013'

const txn = (id: string, bookedOn: string, amountCents: number, description: string, extra: Partial<Txn> = {}): Txn => ({
  id, accountId: 'a1', bookedOn, amountCents, description, note: '', categoryId: C_FOOD, categorySource: 'manual', origin: 'manual',
  importId: null, billId: null, transfer: null, createdAt: `${bookedOn}T10:00:00Z`, ...extra
})
const categories: Category[] = [
  { id: C_HOME, parentId: null, name: 'Casa', kind: 'expense', color: 'slate', icon: 'tag' },
  { id: C_RENT, parentId: C_HOME, name: 'Affitto', kind: 'expense', color: 'slate', icon: 'tag' },
  { id: C_FOOD, parentId: null, name: 'Ristoranti', kind: 'expense', color: 'slate', icon: 'tag' }
]
// December: dinner -80 and refund +40 leave Ristoranti at 40.
const report = (month: string): MonthReport => ({
  month, incomeCents: 200000, spendingCents: 86000,
  categories: [
    { categoryId: C_HOME, name: 'Casa', spendingCents: 80000, previousCents: 75000, avg3Cents: 76000, children: [{ categoryId: C_RENT, name: 'Affitto', spendingCents: 80000, previousCents: 75000, avg3Cents: 76000, children: [] }] },
    { categoryId: C_FOOD, name: 'Ristoranti', spendingCents: 4000, previousCents: 9000, avg3Cents: 6000, children: [] },
    { categoryId: null, name: '', spendingCents: 2000, previousCents: 0, avg3Cents: 0, children: [] }
  ]
})

const calls: { path: string, query: Record<string, string> }[] = []
type Ev = { path: string }
const log = (e: Ev) => {
  const url = new URL(e.path.replace(/^\/_/, ''), 'http://x')
  const query = Object.fromEntries(url.searchParams)
  calls.push({ path: url.pathname, query })
  return query
}

registerEndpoint('/api/me', () => ({ id: 'u', email: 'me@uno.it', name: 'Me' }))
registerEndpoint('/api/projects', () => [])
registerEndpoint('/api/categories', () => categories)
registerEndpoint('/api/reports/month', (e: Ev) => report(log(e).month!))
registerEndpoint('/api/reports/trend', (e: Ev) => {
  const q = log(e)
  // Nothing before September: the chart starts there.
  return ['07', '08', '09', '10', '11', '12'].map(m => m < '09'
    ? { month: `2026-${m}`, incomeCents: 0, spendingCents: 0 }
    : { month: `2026-${m}`, incomeCents: q.categoryId ? 0 : 200000, spendingCents: 80000 })
})
registerEndpoint('/api/reports/top', (e: Ev) => (log(e), [txn('t9', '2026-12-01', -80000, 'AFFITTO DICEMBRE', { categoryId: C_RENT })]))
registerEndpoint('/api/transactions', (e: Ev) => {
  const q = log(e)
  if (q.uncategorized) return [txn('u1', '2026-12-04', -2000, 'BANCOMAT', { categoryId: null }), txn('u2', '2026-12-05', 3000, 'BONIFICO IN', { categoryId: null })]
  return [
    txn('t1', '2026-12-12', -8000, 'TRATTORIA DA MARIO'),
    txn('t2', '2026-12-14', 4000, 'RIMBORSO TRATTORIA'),
    txn('t3', '2026-12-15', -5000, 'GIROCONTO', { transfer: { id: 'x', kind: 'transfer', status: 'confirmed' } })
  ]
})

const plain = (s: string | null | undefined) => (s ?? '').replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim()
// Cell or item texts joined by one space: adjacent elements' texts touch in textContent.
const cells = (el: Element | null | undefined) => [...(el?.children ?? [])].map(c => plain(c.textContent)).filter(Boolean).join(' ')
// A category row is the button that expands it; its first line holds the name.
const row = (name: string) => [...document.querySelectorAll<HTMLElement>('main li > button[aria-expanded]')].find(b => b.querySelector('.truncate')?.textContent?.trim() === name)!
// A category row line by line: name and amount, share, distance from the average.
const lines = (el: Element) => [...el.children].map(c => (c.children.length ? cells(c) : plain(c.textContent))).filter(Boolean).join(' | ')
// A movement as "title date amount".
const movement = (li: Element) => [li.querySelector('.grow > .font-medium'), li.querySelector('.grow > .text-meta'), li.lastElementChild].map(e => plain(e?.textContent)).join(' ')
const button = (label: string) => [...document.querySelectorAll<HTMLButtonElement>('button')].find(b => plain(b.textContent) === label || b.getAttribute('aria-label') === label)!

async function mount(route = '/personal/reports?month=2026-12') {
  useState('uf-today').value = '2026-12-27'
  const w = await mountSuspended(App, { route, attachTo: document.body })
  await vi.waitFor(() => expect(row('Ristoranti')).toBeTruthy())
  return w
}

beforeEach(() => (calls.length = 0))
afterEach(async () => {
  await useNuxtApp().$i18n.setLocale('it')
  document.body.innerHTML = ''
})

describe('reports page', () => {
  it('shows the month figures, each category with its share and its distance from the average, and the top expenses', async () => {
    const w = await mount()
    expect(plain(document.querySelector('main header')?.textContent)).toContain('dicembre 2026')
    expect(cells(document.querySelector('main dl')?.lastElementChild)).toBe('Risparmiato 1.140,00 € Il 57% delle entrate')
    expect(lines(row('Ristoranti'))).toBe('Ristoranti 40,00 € | 5% delle uscite | 20,00 € sotto la media')
    expect(lines(row('Casa'))).toBe('Casa 800,00 € | 93% delle uscite | 40,00 € sopra la media')
    expect(lines(row('Senza categoria'))).toBe('Senza categoria 20,00 € | 2% delle uscite')
    expect([...document.querySelectorAll('ul[aria-label="Spese più grosse"] li')].map(movement)).toEqual(['AFFITTO DICEMBRE 01/12/26 -800,00 €'])
    expect(calls.find(c => c.path === '/api/reports/top')?.query).toEqual({ from: '2026-12-01', to: '2026-12-31' })
    w.unmount()
  })

  it('expands a category to its subcategories and its movements, a refund included and transfers left out', async () => {
    const w = await mount()
    const subs = () => document.querySelector('ul[aria-label="Sottocategorie di Casa"]')
    expect(subs()).toBeNull()
    row('Casa').click()
    await vi.waitFor(() => expect(subs()).toBeTruthy())
    expect(cells(subs()!.firstElementChild)).toBe('Affitto 93% 800,00 €')
    expect(row('Casa').getAttribute('aria-expanded')).toBe('true')
    row('Ristoranti').click()
    const list = () => document.querySelector('ul[aria-label="Movimenti di Ristoranti"]')
    await vi.waitFor(() => expect(list()).toBeTruthy())
    expect([...list()!.querySelectorAll('li')].map(movement)).toEqual(['TRATTORIA DA MARIO 12/12/26 -80,00 €', 'RIMBORSO TRATTORIA 14/12/26 40,00 €'])
    expect(calls.filter(c => c.path === '/api/transactions').at(-1)?.query).toEqual({ month: '2026-12', categoryId: C_FOOD })
    w.unmount()
  })

  it('lists only the outflows of the uncategorized row', async () => {
    const w = await mount()
    row('Senza categoria').click()
    const list = () => document.querySelector('ul[aria-label="Movimenti di Senza categoria"]')
    await vi.waitFor(() => expect(list()).toBeTruthy())
    expect([...list()!.querySelectorAll('li')].map(movement)).toEqual(['BANCOMAT 04/12/26 -20,00 €'])
    expect(calls.find(c => c.path === '/api/transactions')?.query).toEqual({ month: '2026-12', uncategorized: '1' })
    w.unmount()
  })

  it('refetches the report, trend and top expenses when the month changes', async () => {
    const w = await mount()
    calls.length = 0
    button('Mese precedente').click()
    await vi.waitFor(() => expect(plain(document.querySelector('main header')?.textContent)).toContain('novembre 2026'))
    await vi.waitFor(() => expect([...new Set(calls.map(c => c.path))].sort()).toEqual(['/api/reports/month', '/api/reports/top', '/api/reports/trend']))
    expect(calls.find(c => c.path === '/api/reports/month')?.query).toEqual({ month: '2026-11' })
    expect(calls.find(c => c.path === '/api/reports/top')?.query).toEqual({ from: '2026-11-01', to: '2026-11-30' })
    w.unmount()
  })

  it('draws the trend from the first month with movements, in en, and filters it by category', async () => {
    await useNuxtApp().$i18n.setLocale('en')
    const w = await mount()
    const table = () => [...document.querySelectorAll('table.sr-only tbody tr')].map(cells)
    expect(table()).toHaveLength(4)
    expect(table()[3]).toBe('December 2026 €2,000.00 €800.00')
    calls.length = 0
    document.querySelector<HTMLElement>('[role="combobox"]')!.click()
    await vi.waitFor(() => expect(document.querySelector('[role="option"]')).toBeTruthy())
    ;[...document.querySelectorAll<HTMLElement>('[role="option"]')].find(o => plain(o.textContent) === 'Casa › Affitto')!.click()
    await vi.waitFor(() => expect(calls.find(c => c.path === '/api/reports/trend')?.query).toEqual({ month: '2026-12', categoryId: C_RENT }))
    await vi.waitFor(() => expect(table()[3]).toBe('December 2026 €0.00 €800.00'))
    w.unmount()
  })
})
