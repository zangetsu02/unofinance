import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { createError } from 'h3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Category, Rule } from '#shared/personal-types'
import App from '~/app.vue'

const CASA = '0190d000-0000-7000-8000-000000000001'
const BOLLETTE = '0190d000-0000-7000-8000-000000000002'
const STIPENDIO = '0190d000-0000-7000-8000-000000000003'
const RULE = '0190d000-0000-7000-8000-000000000004'

const categories: Category[] = [
  { id: CASA, parentId: null, name: 'Casa', kind: 'expense', color: 'slate', icon: 'tag' },
  { id: BOLLETTE, parentId: CASA, name: 'Bollette', kind: 'expense', color: 'slate', icon: 'tag' },
  { id: STIPENDIO, parentId: null, name: 'Stipendio', kind: 'income', color: 'slate', icon: 'tag' }
]
const rules: Rule[] = [{ id: RULE, pattern: 'ENEL', direction: 'out', categoryId: BOLLETTE, createdAt: '2026-12-01T10:00:00Z' }]

const sent: { method: string, path: string, body: unknown }[] = []
type Ev = { method: string, path: string, web?: { request?: Request } }
const record = async (e: Ev, reply: unknown) => {
  sent.push({ method: e.method, path: e.path.replace(/^\/_/, ''), body: e.method === 'POST' ? await e.web!.request!.json().catch(() => null) : null })
  return reply
}

registerEndpoint('/api/me', () => ({ id: 'u', email: 'me@uno.it', name: 'Me' }))
registerEndpoint('/api/projects', () => [])
registerEndpoint('/api/categories', (e: Ev) => (e.method === 'GET' ? categories : record(e, categories[0])))
registerEndpoint(`/api/categories/${CASA}`, async (e: Ev) => {
  await record(e, null)
  throw createError({ statusCode: 409, statusMessage: 'Category has subcategories' })
})
registerEndpoint('/api/rules', () => rules)
registerEndpoint('/api/rules/apply', (e: Ev) => record(e, { updated: 4 }))

const plain = (s: string | null | undefined) => s?.replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim()
const button = (label: string, root: ParentNode = document) =>
  [...root.querySelectorAll<HTMLButtonElement>('button')].find(b => plain(b.textContent) === label || b.getAttribute('aria-label') === label)!
const press = (key: string) => document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
const main = () => plain(document.querySelector('main')!.textContent)

async function mountPage() {
  const w = await mountSuspended(App, { route: '/personal/categories', attachTo: document.body })
  await vi.waitFor(() => expect(main()).toContain('Bollette'))
  return w
}

beforeEach(() => (sent.length = 0))
afterEach(() => (document.body.innerHTML = ''))

describe('categories page', () => {
  it('lists children under their parent and the rules with their category', async () => {
    const w = await mountPage()
    const cells = (el: Element) => [...el.children].map(c => plain(c.textContent)).filter(Boolean).join(' ')
    // Categories are grouped by kind under a heading each; children follow their parent.
    const group = (heading: string) => [...document.querySelectorAll('main section')].find(s => plain(s.querySelector('h2')?.textContent) === heading)!
    expect([...group('Uscite').querySelectorAll('li')].map(cells)).toEqual(['Casa', 'Bollette'])
    expect([...group('Entrate').querySelectorAll('li')].map(cells)).toEqual(['Stipendio'])
    const rule = [...document.querySelectorAll('main li')].find(li => li.textContent?.includes('ENEL'))!
    expect([...rule.querySelectorAll('.block, [data-hue]')].map(e => plain(e.textContent))).toEqual(['ENEL', 'Uscite', 'Casa › Bollette'])
    w.unmount()
  })

  it('offers only top-level categories as parents', async () => {
    const w = await mountPage()
    press('c')
    await vi.waitFor(() => expect(document.querySelector('[role="dialog"][data-open]')).toBeTruthy())
    const dialog = document.querySelector<HTMLElement>('[role="dialog"][data-open]')!
    const label = [...dialog.querySelectorAll('label')].find(l => plain(l.textContent) === 'Categoria madre')!
    document.getElementById(label.getAttribute('for')!)!.click()
    await vi.waitFor(() => expect(document.querySelectorAll('[role="option"]').length).toBeGreaterThan(0))
    expect([...document.querySelectorAll('[role="option"]')].map(o => plain(o.textContent))).toEqual(['Nessuna (primo livello)', 'Casa', 'Stipendio'])
    w.unmount()
  })

  it('shows why a category with subcategories cannot be deleted', async () => {
    const w = await mountPage()
    button('Elimina Casa').click()
    await vi.waitFor(() => expect(document.querySelector('[role="alertdialog"]')).toBeTruthy())
    button('Elimina', document.querySelector<HTMLElement>('[role="alertdialog"]')!).click()
    await vi.waitFor(() => expect(plain(document.querySelector('main [role="alert"]')?.textContent)).toBe('La categoria ha delle sottocategorie: eliminale o spostale prima.'))
    expect(sent[0]).toMatchObject({ method: 'DELETE', path: `/api/categories/${CASA}` })
    w.unmount()
  })

  it('applies the rules and shows how many movements were categorized', async () => {
    const w = await mountPage()
    button('Applica ai non categorizzati').click()
    await flushPromises()
    await vi.waitFor(() => expect(plain(document.querySelector('main [role="status"]')?.textContent)).toBe('4 movimenti categorizzati'))
    expect(sent[0]).toMatchObject({ method: 'POST', path: '/api/rules/apply' })
    w.unmount()
  })
})
