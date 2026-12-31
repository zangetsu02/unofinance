import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Account, ImportTemplate } from '#shared/personal-types'
import App from '~/app.vue'

const CHK = '0190c000-0000-7000-8000-000000000001'
const TPL = '0190c000-0000-7000-8000-000000000002'
const IMP = '0190c000-0000-7000-8000-000000000003'

const accounts: Account[] = [{ id: CHK, name: 'Conto Fineco', kind: 'checking', openingCents: 0, balanceCents: 0, allocatedCents: 0, availableCents: 0, overAllocated: false }]
const templates: ImportTemplate[] = [{
  id: TPL, name: 'Carta Amex',
  options: { delimiter: ',', skipRows: 0, hasHeader: true, numberFormat: 'dot', dateFormat: 'YYYY-MM-DD', sign: 'inverted', columns: { date: 0, description: 1, amount: 2 } }
}]
const CSV = 'Data;Descrizione;Importo;Uscite\n03/11/2026;ENEL;-12,50;12,50\n05/11/2026;CAFFÈ;-2,50;2,50\n06/11/2026;STIPENDIO;1.000,00;\n'
const preview = {
  rows: [
    { line: 2, bookedOn: '2026-11-03', amountCents: -1250, description: 'ENEL', note: '', fingerprint: 'a', duplicate: true, categoryId: null },
    { line: 3, bookedOn: '2026-11-05', amountCents: -250, description: 'CAFFÈ', note: '', fingerprint: 'b', duplicate: false, categoryId: null },
    { line: 4, bookedOn: '2026-11-06', amountCents: 100000, description: 'STIPENDIO', note: '', fingerprint: 'c', duplicate: false, categoryId: null }
  ],
  errors: [{ line: 5, reason: 'date' }]
}

const sent: { method: string, path: string, body: unknown }[] = []
type Ev = { method: string, path: string, web?: { request?: Request } }
const record = async (e: Ev, reply: unknown) => {
  sent.push({ method: e.method, path: e.path.replace(/^\/_/, '').split('?')[0]!, body: e.method === 'DELETE' ? null : await e.web!.request!.json() })
  return reply
}

registerEndpoint('/api/me', () => ({ id: 'u', email: 'me@uno.it', name: 'Me' }))
registerEndpoint('/api/projects', () => [])
registerEndpoint('/api/accounts', () => accounts)
registerEndpoint('/api/categories', () => [])
registerEndpoint('/api/import-templates', () => templates)
registerEndpoint('/api/imports', (e: Ev) => e.method === 'GET'
  ? [{ id: IMP, accountId: CHK, fileName: 'ottobre.csv', rowCount: 7, createdAt: '2026-12-01T10:00:00Z' }]
  : record(e, { import: { id: IMP, accountId: CHK }, created: 2, proposedTransfers: 1, matchedBills: 0 }))
let previewReply: unknown = preview
registerEndpoint('/api/imports/preview', (e: Ev) => record(e, previewReply))
registerEndpoint(`/api/imports/${IMP}`, (e: Ev) => record(e, null))

const plain = (s: string | null | undefined) => s?.replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim()
const button = (label: string, root: ParentNode = document) =>
  [...root.querySelectorAll<HTMLButtonElement>('button')].find(b => plain(b.textContent) === label || b.getAttribute('aria-label') === label)!
const header = (name: string) => [...document.querySelectorAll('main th')].find(th => plain(th.textContent)?.endsWith(name))!
const checkbox = (label: string) => document.querySelector<HTMLElement>(`[role="checkbox"][aria-label="${label}"]`)!

async function choose(label: string, option: string) {
  const l = [...document.querySelectorAll('main label')].find(l => plain(l.textContent) === label)!
  document.getElementById(l.getAttribute('for')!)!.click()
  await vi.waitFor(() => expect([...document.querySelectorAll('[role="option"]')].some(o => plain(o.textContent) === option)).toBe(true))
  ;[...document.querySelectorAll<HTMLElement>('[role="option"]')].find(o => plain(o.textContent) === option)!.click()
  await flushPromises()
}

async function upload(text: string) {
  const input = document.querySelector<HTMLInputElement>('main input[type="file"]')!
  Object.defineProperty(input, 'files', { value: [new File([text], 'novembre.csv', { type: 'text/csv' })], configurable: true })
  input.dispatchEvent(new Event('change', { bubbles: true }))
  await vi.waitFor(() => expect(plain(document.querySelector('main')!.textContent)).toContain('novembre.csv'))
}

async function mountPage() {
  const w = await mountSuspended(App, { route: '/personal/import', attachTo: document.body })
  await vi.waitFor(() => expect(button('Scegli un file')).toBeTruthy())
  return w
}

async function toPreview() {
  await upload(CSV)
  button('Avanti').click()
  await vi.waitFor(() => expect(header('Descrizione')).toBeTruthy())
  button('Anteprima').click()
  await vi.waitFor(() => expect(checkbox('Seleziona la riga 2')).toBeTruthy())
}

beforeEach(() => {
  sent.length = 0
  previewReply = preview
})
afterEach(() => (document.body.innerHTML = ''))

describe('import page', () => {
  it('fills the form from the chosen template', async () => {
    const w = await mountPage()
    await choose('Template', 'Carta Amex')
    await upload(CSV)
    button('Avanti').click()
    await vi.waitFor(() => expect(document.querySelector('main table')).toBeTruthy())
    const checked = [...document.querySelectorAll('main [data-slot="segmented-control-item"][data-checked]')].map(i => plain(i.textContent))
    expect(checked).toEqual([',', '1,234.56', 'Uscite positive (carte)', 'Una colonna'])
    expect(plain(document.querySelector('main [data-slot="select-trigger"]')?.textContent)).toBe('YYYY-MM-DD')
    w.unmount()
  })

  it('moves the amount label in the sample table when the amount column changes', async () => {
    const w = await mountPage()
    await upload(CSV)
    button('Avanti').click()
    await vi.waitFor(() => expect(header('Uscite')).toBeTruthy())
    expect(plain(header('Uscite').textContent)).toBe('Uscite')
    expect(plain(header('Importo').textContent)).toBe('Importo Importo')
    await choose('Importo', 'Uscite')
    expect(plain(header('Uscite').textContent)).toBe('Importo Uscite')
    expect(plain(header('Importo').textContent)).toBe('Importo')
    w.unmount()
  })

  it('leaves duplicates unchecked and imports only the checked lines', async () => {
    const w = await mountPage()
    await toPreview()
    expect(sent[0]).toMatchObject({ method: 'POST', path: '/api/imports/preview', body: { accountId: CHK, text: CSV } })
    expect(checkbox('Seleziona la riga 2').getAttribute('aria-checked')).toBe('false')
    expect(checkbox('Seleziona la riga 3').getAttribute('aria-checked')).toBe('true')
    expect(plain(document.querySelector('main')!.textContent)).toContain('Riga 5: data non valida')
    checkbox('Seleziona la riga 4').click()
    await flushPromises()
    button('Importa un movimento').click()
    await vi.waitFor(() => expect(sent).toHaveLength(2))
    expect(sent[1]).toMatchObject({ method: 'POST', path: '/api/imports', body: { accountId: CHK, templateId: null, fileName: 'novembre.csv', lines: [3] } })
    await vi.waitFor(() => expect(plain(document.querySelector('main')!.textContent)).toContain('2 movimenti importati'))
    w.unmount()
  })

  it('reads the format from the file when there is no template', async () => {
    const w = await mountPage()
    await upload('Data operazione,Nome,Importo\n03/11/2026,ENEL,-12.50\n05/11/2026,BAR,-2.50\n')
    button('Avanti').click()
    await vi.waitFor(() => expect(document.querySelector('main table')).toBeTruthy())
    const checked = [...document.querySelectorAll('main [data-slot="segmented-control-item"][data-checked]')].map(i => plain(i.textContent))
    expect(checked).toEqual([',', '1,234.56', 'Uscite negative', 'Una colonna'])
    expect(plain(document.querySelector('main')!.textContent)).toContain('Colonne e formati riconosciuti dal file')
    w.unmount()
  })

  it('groups errors of one kind and offers the number format that reads them', async () => {
    const text = 'Data;Descrizione;Importo\n03/11/2026;ENEL;-12.50\n05/11/2026;BAR;-2.50\n'
    previewReply = { rows: [], errors: [{ line: 2, reason: 'amount' }, { line: 3, reason: 'amount' }] }
    const w = await mountPage()
    await upload(text)
    button('Avanti').click()
    await vi.waitFor(() => expect(document.querySelector('main table')).toBeTruthy())
    ;[...document.querySelectorAll<HTMLElement>('main [data-slot="segmented-control-item"]')].find(i => plain(i.textContent) === '1.234,56')!.click()
    await flushPromises()
    button('Anteprima').click()
    await vi.waitFor(() => expect(plain(document.querySelector('main')!.textContent)).toContain('2 righe (2, 3): importo non valido'))
    previewReply = preview
    button('Usa 1,234.56 e riprova').click()
    await vi.waitFor(() => expect(sent).toHaveLength(2))
    expect(sent[1]).toMatchObject({ path: '/api/imports/preview', body: { options: { numberFormat: 'dot' } } })
    w.unmount()
  })

  it('asks before undoing an import, then deletes it', async () => {
    const w = await mountPage()
    button('Annulla l’import di ottobre.csv').click()
    await vi.waitFor(() => expect(document.querySelector('[role="alertdialog"]')).toBeTruthy())
    const dialog = document.querySelector<HTMLElement>('[role="alertdialog"]')!
    expect(plain(dialog.textContent)).toContain('Annullare l’import di «ottobre.csv»?')
    expect(plain(dialog.textContent)).toContain('I 7 movimenti importati vengono eliminati')
    expect(sent).toHaveLength(0)
    button('Annulla import', dialog).click()
    await vi.waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]).toMatchObject({ method: 'DELETE', path: `/api/imports/${IMP}` })
    w.unmount()
  })
})
