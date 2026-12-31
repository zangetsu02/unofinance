import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Account, Bill, Category } from '#shared/personal-types'
import App from '~/app.vue'

const CHK = '0190d000-0000-7000-8000-000000000001'
const CAT = '0190d000-0000-7000-8000-000000000002'
const ENEL = '0190d000-0000-7000-8000-000000000011'
const NETFLIX = '0190d000-0000-7000-8000-000000000012'
const GYM = '0190d000-0000-7000-8000-000000000013'

const accounts: Account[] = [{ id: CHK, name: 'Conto Fineco', kind: 'checking', openingCents: 0, balanceCents: 0, allocatedCents: 0, availableCents: 0, overAllocated: false }]
const categories: Category[] = [{ id: CAT, parentId: null, name: 'Casa', kind: 'expense', color: 'slate', icon: 'tag' }]
const bill = (id: string, name: string, kind: Bill['kind'], amountCents: number, dueDay: number, status: Bill['status'] = 'active'): Bill => ({
  id, name, kind, amountCents, amountMode: 'fixed', dueDay, accountId: CHK, categoryId: null, startOn: '2026-09-01',
  endMode: 'never', endOn: null, endCount: null, matchKey: name.toUpperCase(), status
})
const enel = bill(ENEL, 'Enel Energia', 'bill', 7840, 5)
const netflix = bill(NETFLIX, 'Netflix', 'subscription', 1299, 28)
const gym = bill(GYM, 'Palestra', 'subscription', 3500, 15, 'proposed')
let proposed: Bill[] = []
const view = () => ({ overdue: [enel], thisMonth: [{ bill: netflix, status: 'due' }], next: [enel, netflix], subscriptionsMonthlyCents: 1299, subscriptionsYearlyCents: 15588, proposed })

const sent: { method: string, path: string, body: unknown }[] = []
type Ev = { method: string, path: string, web?: { request?: Request } }
const record = async (e: Ev) => sent.push({ method: e.method, path: e.path.replace(/^\/_/, '').split('?')[0]!, body: e.method === 'DELETE' ? null : await e.web!.request!.json().catch(() => null) })
registerEndpoint('/api/me', () => ({ id: 'u', email: 'me@uno.it', name: 'Me' }))
registerEndpoint('/api/projects', () => [])
registerEndpoint('/api/accounts', () => accounts)
registerEndpoint('/api/categories', () => categories)
registerEndpoint('/api/bills', async (e: Ev) => (e.method === 'GET' ? view() : (await record(e), enel)))
registerEndpoint('/api/bills/detect', async (e: Ev) => {
  await record(e)
  proposed = [gym]
  return proposed
})
registerEndpoint(`/api/bills/${GYM}`, async (e: Ev) => {
  await record(e)
  proposed = []
  return gym
})

const plain = (s: string | null | undefined) => s?.replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim()
const rows = () => [...document.querySelectorAll<HTMLElement>('main section li')]
const row = (text: string) => rows().find(r => r.textContent?.includes(text))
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

async function mount() {
  useState('uf-today').value = '2026-12-27'
  const w = await mountSuspended(App, { route: '/personal/bills', attachTo: document.body })
  await vi.waitFor(() => expect(row('Netflix')).toBeTruthy())
  return w
}

beforeEach(() => {
  sent.length = 0
  proposed = []
})
afterEach(() => (document.body.innerHTML = ''))

describe('bills page', () => {
  it('lists the overdue bill first with its status in warn text', async () => {
    const w = await mount()
    const first = rows()[0]!
    expect(first.textContent).toContain('Enel Energia')
    expect(plain(first.querySelector('.text-warn')?.textContent)).toBe('Scaduta il 05/12/26')
    expect(plain(row('Netflix')!.textContent)).toContain('Entro il 28/12/26')
    w.unmount()
  })

  it('shows the monthly and yearly subscription totals', async () => {
    const w = await mount()
    const totals = plain(document.querySelector('main [data-totals]')?.textContent)
    expect(totals).toContain('12,99 €')
    expect(totals).toContain('155,88 €')
    w.unmount()
  })

  it('detects recurring movements, lists the proposals and dismisses one', async () => {
    const w = await mount()
    button('Rileva ricorrenti').click()
    await vi.waitFor(() => expect(row('Palestra')).toBeTruthy())
    expect(sent[0]).toMatchObject({ method: 'POST', path: '/api/bills/detect' })
    button('Scarta', row('Palestra')).click()
    await vi.waitFor(() => expect(sent).toHaveLength(2))
    expect(sent[1]).toEqual({ method: 'PATCH', path: `/api/bills/${GYM}`, body: { status: 'dismissed' } })
    await vi.waitFor(() => expect(row('Palestra')).toBeUndefined())
    w.unmount()
  })

  it('creates a bill from the c key with the end mode and a match key from the name', async () => {
    const w = await mount()
    press('c')
    await vi.waitFor(() => expect(dialog()).toBeTruthy())
    await type(field('Nome'), 'Mutuo casa')
    await type(field('Importo'), '650')
    await type(field('Giorno previsto'), '10')
    button('Dopo N volte', dialog()!).click()
    await flushPromises()
    await type(field('Numero di volte'), '240')
    button('Crea', dialog()!).click()
    await vi.waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]).toMatchObject({
      method: 'POST',
      path: '/api/bills',
      body: { name: 'Mutuo casa', kind: 'bill', amountCents: 65000, amountMode: 'fixed', dueDay: 10, accountId: CHK, categoryId: null, startOn: '2026-12-27', endMode: 'count', endOn: null, endCount: 240, matchKey: 'MUTUO CASA' }
    })
    w.unmount()
  })
})
