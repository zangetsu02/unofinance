import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { createError } from 'h3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Account, Jar } from '#shared/personal-types'
import App from '~/app.vue'

const CHK = '0190b000-0000-7000-8000-000000000001'
const CARD = '0190b000-0000-7000-8000-000000000002'
const DEP = '0190b000-0000-7000-8000-000000000003'
const JAR = '0190b000-0000-7000-8000-000000000004'
const P = '0190b000-0000-7000-8000-000000000005'

const accounts = (): Account[] => [
  { id: CHK, name: 'Conto Fineco', kind: 'checking', openingCents: 0, balanceCents: 120000, allocatedCents: 30000, availableCents: 90000, overAllocated: false },
  { id: CARD, name: 'Carta Visa', kind: 'card', openingCents: 0, balanceCents: -45050, allocatedCents: 0, availableCents: -45050, overAllocated: false },
  { id: DEP, name: 'Deposito', kind: 'deposit', openingCents: 0, balanceCents: 10000, allocatedCents: 20000, availableCents: -10000, overAllocated: true }
]
const jars = (): Jar[] => [{ id: JAR, accountId: CHK, name: 'Vacanze', targetCents: 100000, targetOn: '2027-07-01', balanceCents: 30000 }]

const sent: { method: string, path: string, body: unknown }[] = []
type Ev = { method: string, path: string, web?: { request?: Request } }
const record = async (e: Ev, get: () => unknown, reply: unknown = null) => {
  if (e.method === 'GET') return get()
  sent.push({ method: e.method, path: e.path.replace(/^\/_/, '').split('?')[0]!, body: e.method === 'DELETE' ? null : await e.web!.request!.json() })
  return reply
}

registerEndpoint('/api/me', () => ({ id: 'u', email: 'me@uno.it', name: 'Me' }))
registerEndpoint('/api/projects', () => [{ id: P, name: 'Con Marco' }])
registerEndpoint(`/api/projects/${P}`, () => ({ id: P, name: 'Con Marco', createdAt: '2026-01-01' }))
registerEndpoint(`/api/projects/${P}/resources`, () => [])
registerEndpoint('/api/accounts', (e: Ev) => record(e, accounts, accounts()[0]))
registerEndpoint(`/api/accounts/${CHK}`, (e: Ev) => record(e, accounts, accounts()[0]))
registerEndpoint('/api/jars', (e: Ev) => record(e, jars, jars()[0]))
registerEndpoint('/api/transactions', () => [])
registerEndpoint(`/api/jars/${JAR}/moves`, async (e: Ev) => {
  await record(e, () => [])
  throw createError({ statusCode: 400, statusMessage: 'Jar exceeds available balance' })
})

const plain = (s: string | null | undefined) => s?.replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim()
const row = (name: string) => [...document.querySelectorAll<HTMLElement>('main tbody tr, main li')].find(r => r.textContent?.includes(name))!
const button = (label: string, root: ParentNode = document) =>
  [...root.querySelectorAll<HTMLButtonElement>('button')].find(b => plain(b.textContent) === label || b.getAttribute('aria-label') === label)!
const menuItem = (label: string) => [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(m => plain(m.textContent) === label)!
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
const sidebarLinks = () => [...document.querySelectorAll<HTMLAnchorElement>('aside a')].map(a => a.getAttribute('href'))

async function mount(route: string, ready: string) {
  useState('uf-today').value = '2026-12-27'
  const w = await mountSuspended(App, { route, attachTo: document.body })
  await vi.waitFor(() => expect(row(ready)).toBeTruthy())
  return w
}

beforeEach(() => (sent.length = 0))
afterEach(() => (document.body.innerHTML = ''))

describe('accounts page', () => {
  it('shows a card balance in the negative tone and warns in text on an over-allocated account', async () => {
    const w = await mount('/personal/accounts', 'Carta Visa')
    expect(plain(row('Carta Visa').querySelector('.text-neg')?.textContent)).toBe('-450,50 €')
    expect(plain(row('Carta Visa').textContent)).toContain('Carta')
    expect(plain(row('Deposito').textContent)).toContain('Accantonato oltre il saldo')
    expect(plain(row('Conto Fineco').textContent)).not.toContain('Accantonato oltre il saldo')
    w.unmount()
  })

  it('creates an account from the c key, posting the bank figure of today as the opening balance', async () => {
    const w = await mount('/personal/accounts', 'Carta Visa')
    press('c')
    await vi.waitFor(() => expect(dialog()).toBeTruthy())
    await type(field('Nome'), 'Contanti')
    await type(field('Disponibile in banca oggi'), '1.234,56')
    dialog()!.querySelector<HTMLElement>('[role="switch"]')!.click()
    await flushPromises()
    button('Crea', dialog()!).click()
    await vi.waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]).toMatchObject({ method: 'POST', path: '/api/accounts', body: { name: 'Contanti', kind: 'checking', openingCents: -123456 } })
    w.unmount()
  })

  it('aligns an account with the bank by moving its opening balance by the gap', async () => {
    const w = await mount(`/personal/accounts/${CHK}`, 'Vacanze')
    button('Modifica conto').click()
    await vi.waitFor(() => expect(dialog()).toBeTruthy())
    expect(plain(field('Disponibile in banca oggi').value)).toBe('900,00 €')
    await type(field('Disponibile in banca oggi'), '950,00')
    button('Salva', dialog()!).click()
    await vi.waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]).toMatchObject({ method: 'PATCH', path: `/api/accounts/${CHK}`, body: { name: 'Conto Fineco', kind: 'checking', openingCents: 5000 } })
    w.unmount()
  })

  it('shows the reason when a jar deposit is refused and keeps the dialog open', async () => {
    const w = await mount(`/personal/accounts/${CHK}`, 'Vacanze')
    expect(plain(row('Vacanze').textContent)).toContain('30%')
    button('Azioni per Vacanze').click()
    await vi.waitFor(() => expect(menuItem('Accantona')).toBeTruthy())
    menuItem('Accantona').click()
    await vi.waitFor(() => expect(dialog()).toBeTruthy())
    await type(field('Importo'), '1.000')
    button('Accantona', dialog()!).click()
    await vi.waitFor(() => expect(plain(dialog()?.querySelector('[role="alert"]')?.textContent)).toBe('L’importo supera il disponibile del conto'))
    expect(sent[0]).toMatchObject({ method: 'POST', path: `/api/jars/${JAR}/moves`, body: { amountCents: 100000, movedOn: '2026-12-27', note: '' } })
    w.unmount()
  })

  it('updates a jar to the amount the bank shows by posting only the difference', async () => {
    const w = await mount(`/personal/accounts/${CHK}`, 'Vacanze')
    button('Aggiorna importo', row('Vacanze')).click()
    await vi.waitFor(() => expect(dialog()).toBeTruthy())
    expect(plain(field('Importo nella box').value)).toBe('300,00 €')
    await type(field('Importo nella box'), '325,50')
    button('Aggiorna importo', dialog()!).click()
    await vi.waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]).toMatchObject({ method: 'POST', path: `/api/jars/${JAR}/moves`, body: { amountCents: 2550, movedOn: '2026-12-27' } })
    w.unmount()
  })
})

describe('personal navigation', () => {
  const personal = ['/personal', '/personal/transactions', '/personal/accounts', '/personal/import', '/personal/categories', '/personal/transfers', '/personal/bills', '/personal/reports']

  it('lists the eight personal pages in the personal context only', async () => {
    let w = await mount('/personal/accounts', 'Carta Visa')
    expect(personal.every(p => sidebarLinks().includes(p))).toBe(true)
    w.unmount()
    w = await mountSuspended(App, { route: `/p/${P}/resources`, attachTo: document.body })
    await vi.waitFor(() => expect(sidebarLinks()).toContain(`/p/${P}/resources`))
    expect(sidebarLinks().filter(p => p?.startsWith('/personal/'))).toEqual([])
    press('g')
    press('t')
    await vi.waitFor(() => expect(useRouter().currentRoute.value.path).toBe('/personal/transactions'))
    w.unmount()
  })
})
