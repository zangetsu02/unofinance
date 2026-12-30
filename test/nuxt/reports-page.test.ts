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
  return ['07', '08', '09', '10', '11', '12'].map(m => ({ month: `2026-${m}`, incomeCents: q.categoryId ? 0 : 200000, spendingCents: 80000 }))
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
const row = (name: string) => [...document.querySelectorAll<HTMLElement>('main tbody tr')].find(r => r.querySelector('td')?.textContent?.trim() === name)!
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
  it('shows the month figures, the category table with comparisons and the top expenses', async () => {
    const w = await mount()
    expect(plain(document.querySelector('main header')?.textContent)).toContain('dicembre 2026')
    expect(cells(row('Ristoranti'))).toBe('Ristoranti 40,00 € 90,00 € 60,00 € -50,00 €')
    expect(cells(row('Casa'))).toBe('Casa 800,00 € 750,00 € 760,00 € +50,00 €')
    expect(row('Senza categoria')).toBeTruthy()
    expect(plain(document.body.textContent)).toContain('AFFITTO DICEMBRE')
    expect(calls.find(c => c.path === '/api/reports/top')?.query).toEqual({ from: '2026-12-01', to: '2026-12-31' })
    w.unmount()
  })

  it('expands a category to its subcategories and its movements, a refund included and transfers left out', async () => {
    const w = await mount()
    expect(row('Affitto')).toBeUndefined()
    button('Casa').click()
    await vi.waitFor(() => expect(row('Affitto')).toBeTruthy())
    expect(button('Casa').getAttribute('aria-expanded')).toBe('true')
    button('Ristoranti').click()
    const list = () => document.querySelector('ul[aria-label="Movimenti di Ristoranti"]')
    await vi.waitFor(() => expect(list()).toBeTruthy())
    expect([...list()!.querySelectorAll('li')].map(cells)).toEqual(['12/12/26 TRATTORIA DA MARIO -80,00 €', '14/12/26 RIMBORSO TRATTORIA 40,00 €'])
    expect(calls.filter(c => c.path === '/api/transactions').at(-1)?.query).toEqual({ month: '2026-12', categoryId: C_FOOD })
    w.unmount()
  })

  it('lists only the outflows of the uncategorized row', async () => {
    const w = await mount()
    button('Senza categoria').click()
    const list = () => document.querySelector('ul[aria-label="Movimenti di Senza categoria"]')
    await vi.waitFor(() => expect(list()).toBeTruthy())
    expect([...list()!.querySelectorAll('li')].map(cells)).toEqual(['04/12/26 BANCOMAT -20,00 €'])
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

  it('draws the 6-month trend in en and filters it by category', async () => {
    await useNuxtApp().$i18n.setLocale('en')
    const w = await mount()
    const table = () => [...document.querySelectorAll('table.sr-only tbody tr')].map(cells)
    expect(table()[5]).toBe('December 2026 €2,000.00 €800.00')
    calls.length = 0
    document.querySelector<HTMLElement>('[role="combobox"]')!.click()
    await vi.waitFor(() => expect(document.querySelector('[role="option"]')).toBeTruthy())
    ;[...document.querySelectorAll<HTMLElement>('[role="option"]')].find(o => plain(o.textContent) === 'Casa › Affitto')!.click()
    await vi.waitFor(() => expect(calls.find(c => c.path === '/api/reports/trend')?.query).toEqual({ month: '2026-12', categoryId: C_RENT }))
    await vi.waitFor(() => expect(table()[5]).toBe('December 2026 €0.00 €800.00'))
    w.unmount()
  })
})
