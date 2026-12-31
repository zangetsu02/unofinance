import { readFileSync, rmSync } from 'node:fs'
import { $fetch, fetch, setup } from '@nuxt/test-utils/e2e'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { v7 as uuidv7 } from 'uuid'
import { eq, inArray, or } from 'drizzle-orm'
import { closeDB, createDB } from '../../server/utils/db'
import { accounts, imports, transactions, transfers, user } from '../../server/database/schema'
import { env, login, seedDir } from './helpers'
import { decodeCsv } from '../../shared/csv'
import type { Account, Category, ImportTemplate, ImportTemplateOptions, ParsedRow, RowError, Txn } from '../../shared/personal-types'

const { dir, url, foreignAccountId } = await seedDir({ foreignPersonal: true })

// Pairs only Task 5's routes can create, written before the server opens the single-process PGlite dir.
async function seedImportWithTransfers() {
  const db = createDB(url)
  try {
    const [me] = await db.select({ id: user.id }).from(user).where(eq(user.email, 'me@uno.it'))
    const userId = me!.id
    const [checkingId, cashId, depositId, importId, outId, genId, manualId] = Array.from({ length: 7 }, () => uuidv7())
    await db.insert(accounts).values([
      { id: checkingId!, userId, name: 'Seed conto', kind: 'checking' },
      { id: cashId!, userId, name: 'Seed contanti', kind: 'cash' },
      { id: depositId!, userId, name: 'Seed deposito', kind: 'deposit' }
    ])
    await db.insert(imports).values({ id: importId!, userId, accountId: checkingId!, fileName: 'seed.csv', rowCount: 1 })
    const txn = (id: string, accountId: string, amountCents: number, extra: object = {}) =>
      ({ id, userId, accountId, bookedOn: '2026-09-10', amountCents, description: 'Prelievo', origin: 'manual', fingerprint: `2026-09-10|${amountCents}|PRELIEVO`, ...extra })
    await db.insert(transactions).values([
      txn(outId!, checkingId!, -20000, { origin: 'csv', importId }),
      txn(genId!, cashId!, 20000),
      txn(manualId!, depositId!, 20000)
    ])
    await db.insert(transfers).values([
      { id: uuidv7(), userId, kind: 'transfer', status: 'confirmed', outTxnId: outId!, inTxnId: genId!, generatedTxnId: genId! },
      { id: uuidv7(), userId, kind: 'transfer', status: 'rejected', outTxnId: outId!, inTxnId: manualId! }
    ])
    return { importId: importId!, cashId: cashId!, depositId: depositId!, outId: outId!, genId: genId!, manualId: manualId! }
  } finally {
    await closeDB(db)
  }
}
const seeded = await seedImportWithTransfers()

const fixture = (name: string) => new Uint8Array(readFileSync(new URL(`../fixtures/csv/${name}`, import.meta.url)))
const bankOptions: ImportTemplateOptions = {
  delimiter: ';', skipRows: 2, hasHeader: true, numberFormat: 'comma', dateFormat: 'DD/MM/YYYY', sign: 'signed',
  columns: { date: 0, description: 1, amount: 2, note: 3 }
}
const cardOptions: ImportTemplateOptions = {
  delimiter: ',', skipRows: 0, hasHeader: true, numberFormat: 'dot', dateFormat: 'YYYY-MM-DD', sign: 'inverted',
  columns: { date: 0, description: 1, amount: 2 }
}

type PreviewRow = ParsedRow & { duplicate: boolean, categoryId: string | null }
type ImportRecord = { id: string, accountId: string, fileName: string, rowCount: number, createdAt: string }
type ImportResult = { import: ImportRecord, created: number, proposedTransfers: number, matchedBills: number }

describe('personal csv import', async () => {
  // Registered before setup() so it runs after the server has released the single-process PGlite dir.
  afterAll(async () => {
    const db = createDB(url)
    try {
      const ids = [seeded.outId, seeded.genId, seeded.manualId]
      expect(await db.select().from(transfers).where(or(inArray(transfers.outTxnId, ids), inArray(transfers.inTxnId, ids)))).toEqual([])
      expect((await db.select({ id: transactions.id }).from(transactions).where(inArray(transactions.id, ids))).map(t => t.id)).toEqual([seeded.manualId])
    } finally {
      await closeDB(db)
      rmSync(dir, { recursive: true, force: true })
    }
  })
  await setup({ env: env(url) })
  let headers: Record<string, string> = {}
  beforeAll(async () => { headers = { cookie: `${await login()}; uf-locale=it` } })

  const send = async (path: string, method: string, body?: unknown) =>
    fetch(path, { method, headers: { ...headers, 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) })
  const post = async <T>(path: string, body: unknown, status = 201) => {
    const res = await send(path, 'POST', body)
    expect(res.status).toBe(status)
    return await res.json() as T
  }
  const balance = async (id: string) => (await $fetch<Account[]>('/api/accounts', { headers })).find(a => a.id === id)!.balanceCents
  const preview = (accountId: string, options: ImportTemplateOptions, text: string) =>
    post<{ rows: PreviewRow[], errors: RowError[] }>('/api/imports/preview', { accountId, options, text }, 200)

  it('requires a session', async () => {
    for (const path of ['/api/imports', '/api/import-templates']) expect((await fetch(path)).status).toBe(401)
  })

  it('manages templates', async () => {
    expect((await send('/api/import-templates', 'POST', { name: 'X', options: { ...bankOptions, skipRows: 51 } })).status).toBe(400)
    const both = { ...bankOptions, columns: { date: 0, description: 1, amount: 2, inflow: 3, outflow: 4 } }
    expect((await send('/api/import-templates', 'POST', { name: 'X', options: both })).status).toBe(400)
    const tpl = await post<ImportTemplate>('/api/import-templates', { name: 'Banca', options: bankOptions })
    expect(tpl).toMatchObject({ name: 'Banca', options: bankOptions })
    const inOut = { ...cardOptions, columns: { date: 0, description: 1, inflow: 2, outflow: 3 } }
    const patched = await send(`/api/import-templates/${tpl.id}`, 'PATCH', { name: 'Banca 2', options: inOut })
    expect(await patched.json()).toEqual({ id: tpl.id, name: 'Banca 2', options: inOut })
    expect(await $fetch<ImportTemplate[]>('/api/import-templates', { headers })).toEqual([{ id: tpl.id, name: 'Banca 2', options: inOut }])
    for (const [path, method] of [[`/api/import-templates/${uuidv7()}`, 'PATCH'], [`/api/import-templates/${uuidv7()}`, 'DELETE'], ['/api/import-templates/x', 'DELETE']] as const) {
      expect((await send(path, method, method === 'PATCH' ? { name: 'x', options: bankOptions } : undefined)).status).toBe(404)
    }
    expect((await send(`/api/import-templates/${tpl.id}`, 'DELETE')).status).toBe(204)
    expect(await $fetch('/api/import-templates', { headers })).toEqual([])
  })

  it('previews, imports, flags duplicates and undoes a bank export', async () => {
    const decoded = decodeCsv(fixture('bank-oct-nov-win1252.csv'))
    expect(decoded.encoding).toBe('windows-1252')
    const spesa = (await $fetch<Category[]>('/api/categories', { headers })).find(c => c.name === 'Spesa')!
    await post('/api/rules', { pattern: 'ESSELUNGA', direction: 'out', categoryId: spesa.id })
    const acc = await post<Account>('/api/accounts', { name: 'Conto', kind: 'checking', openingCents: 50000 })
    const tpl = await post<ImportTemplate>('/api/import-templates', { name: 'Banca', options: bankOptions })

    expect((await send('/api/imports/preview', 'POST', { accountId: foreignAccountId, options: bankOptions, text: decoded.text })).status).toBe(404)
    const first = await preview(acc.id, bankOptions, decoded.text)
    expect(first.errors).toEqual([{ line: 9, reason: 'date' }])
    expect(first.rows.map(r => [r.line, r.amountCents, r.duplicate])).toEqual([
      [4, 123456, false], [5, -250, false], [6, -250, false], [7, -4520, false], [10, -1250, false], [11, -10000, false]
    ])
    expect(first.rows[1]!.description).toBe('Caffè Centrale')
    expect(first.rows[3]).toMatchObject({ description: 'PAGAMENTO POS; ESSELUNGA MILANO', categoryId: spesa.id })
    expect(first.rows[0]!.categoryId).toBeNull()

    const body = { accountId: acc.id, templateId: tpl.id, fileName: 'ottobre.csv', options: bankOptions, text: decoded.text }
    expect((await send('/api/imports', 'POST', { ...body, lines: [4, 9] })).status).toBe(400) // 9 is the bad-date row
    expect((await send('/api/imports', 'POST', { ...body, templateId: uuidv7(), lines: [4] })).status).toBe(404)
    expect(await $fetch(`/api/imports?accountId=${acc.id}`, { headers })).toEqual([])
    expect(await balance(acc.id)).toBe(50000)

    const done = await post<ImportResult>('/api/imports', { ...body, lines: first.rows.map(r => r.line) })
    expect(done).toMatchObject({ created: 6, proposedTransfers: 0, matchedBills: 0, import: { accountId: acc.id, fileName: 'ottobre.csv', rowCount: 6 } })
    expect(await balance(acc.id)).toBe(50000 + 123456 - 250 - 250 - 4520 - 1250 - 10000)
    const oct = await $fetch<Txn[]>(`/api/transactions?accountId=${acc.id}&month=2026-10`, { headers })
    expect(oct).toHaveLength(4)
    expect(oct.every(t => t.origin === 'csv' && t.importId === done.import.id)).toBe(true)
    expect(oct.find(t => t.amountCents === -4520)).toMatchObject({ categoryId: spesa.id, categorySource: 'rule' })
    expect(await $fetch<ImportRecord[]>(`/api/imports?accountId=${acc.id}`, { headers })).toEqual([done.import])

    // Same file again: every row is already there.
    expect((await preview(acc.id, bankOptions, decoded.text)).rows.every(r => r.duplicate)).toBe(true)
    // A file overlapping by one month: only December is new.
    const overlap = await preview(acc.id, bankOptions, decodeCsv(fixture('bank-nov-dec.csv')).text)
    expect(overlap.rows.map(r => [r.bookedOn, r.duplicate])).toEqual([
      ['2026-11-03', true], ['2026-11-15', true], ['2026-12-01', false], ['2026-12-10', false]
    ])
    const dec = await post<ImportResult>('/api/imports', { ...body, fileName: 'dicembre.csv', text: decodeCsv(fixture('bank-nov-dec.csv')).text, lines: [6, 7] })
    expect(dec.created).toBe(2)
    expect((await $fetch<ImportRecord[]>(`/api/imports?accountId=${acc.id}`, { headers })).map(i => i.id)).toEqual([dec.import.id, done.import.id])

    const before = await balance(acc.id)
    expect((await send(`/api/imports/${done.import.id}`, 'DELETE')).status).toBe(204)
    expect(await balance(acc.id)).toBe(before - (123456 - 250 - 250 - 4520 - 1250 - 10000))
    for (const month of ['2026-10', '2026-11']) expect(await $fetch(`/api/transactions?accountId=${acc.id}&month=${month}`, { headers })).toEqual([])
    expect((await $fetch<Txn[]>(`/api/transactions?accountId=${acc.id}&month=2026-12`, { headers })).map(t => t.importId)).toEqual([dec.import.id, dec.import.id])
    expect((await send(`/api/imports/${done.import.id}`, 'DELETE')).status).toBe(404)
    expect((await send('/api/imports/not-a-uuid', 'DELETE')).status).toBe(404)
  })

  it('undoes the transfers an import took part in, generated counterparts included', async () => {
    expect(await balance(seeded.cashId)).toBe(20000)
    const checking = await post<Account>('/api/accounts', { name: 'Giro', kind: 'checking' })
    const savings = await post<Account>('/api/accounts', { name: 'Risparmi', kind: 'deposit' })
    const pairIn = await post<Txn>('/api/transactions', { accountId: savings.id, bookedOn: '2026-11-03', amountCents: 50000, description: 'Giroconto' })
    const text = 'Data;Descrizione;Importo\n01/11/2026;Giroconto;-500,00\n'
    const options = { ...bankOptions, skipRows: 0, columns: { date: 0, description: 1, amount: 2 } }
    const res = await post<ImportResult>('/api/imports', { accountId: checking.id, templateId: null, fileName: 'giro.csv', options, text, lines: [2] })
    expect(res.proposedTransfers).toBe(1)
    expect((await $fetch<Txn[]>(`/api/transactions?accountId=${savings.id}&month=2026-11`, { headers }))[0]!.transfer).toMatchObject({ status: 'pending' })

    expect((await send(`/api/imports/${res.import.id}`, 'DELETE')).status).toBe(204)
    expect(await balance(checking.id)).toBe(0)
    expect((await $fetch<Txn[]>(`/api/transactions?accountId=${savings.id}&month=2026-11`, { headers }))[0]).toMatchObject({ id: pairIn.id, transfer: null })

    // Seeded import: its withdrawal has a confirmed pair with a generated cash inflow and a rejected pair with a manual deposit inflow.
    expect((await send(`/api/imports/${seeded.importId}`, 'DELETE')).status).toBe(204)
    expect(await balance(seeded.cashId)).toBe(0)
    expect(await balance(seeded.depositId)).toBe(20000)
  })

  it('imports a card export with positive spending', async () => {
    const card = await post<Account>('/api/accounts', { name: 'Carta', kind: 'card' })
    const { text } = decodeCsv(fixture('card-nov.csv'))
    const { rows, errors } = await preview(card.id, cardOptions, text)
    expect(errors).toEqual([])
    expect(rows.map(r => [r.description, r.amountCents])).toEqual([['AMAZON EU, SARL', -2999], ['NETFLIX.COM', -1299], ['REFUND AMAZON', 2999]])
    await post<ImportResult>('/api/imports', { accountId: card.id, templateId: null, fileName: 'carta.csv', options: cardOptions, text, lines: [2, 3, 4] })
    expect(await balance(card.id)).toBe(-1299)
  })

  it('names PayPal movements from a PayPal export without adding rows', async () => {
    const acc = await post<Account>('/api/accounts', { name: 'Hype', kind: 'checking' })
    const cats = await $fetch<Category[]>('/api/categories', { headers })
    await post('/api/rules', { pattern: 'HOSTINGER', direction: 'out', categoryId: cats[0]!.id })
    const bank = await post<Txn>('/api/transactions', { accountId: acc.id, bookedOn: '2026-12-29', amountCents: -1951, description: 'Paypal Europe S.a.r.l.', note: '1055/PAYPAL' })
    await post<Txn>('/api/transactions', { accountId: acc.id, bookedOn: '2026-12-20', amountCents: -999, description: 'Paypal Europe S.a.r.l.' })
    const options: ImportTemplateOptions = { delimiter: ',', skipRows: 0, hasHeader: true, numberFormat: 'comma', dateFormat: 'DD/MM/YYYY', sign: 'signed', mode: 'paypal', columns: { date: 0, description: 1, amount: 2 } }
    const text = '"Data","Nome","Totale"\n"25/12/2026","Hostinger International","-19,51"\n"25/12/2026","","19,51"\n"23/12/2026","Zalando SE","-175,91"\n'
    const p = await post<{ matched: (ParsedRow & { txn: { id: string } })[], unmatched: ParsedRow[] }>('/api/imports/paypal/preview', { accountId: acc.id, options, text }, 200)
    expect(p.matched.map(m => [m.line, m.txn.id])).toEqual([[2, bank.id]])
    expect(p.unmatched.map(u => u.description)).toEqual(['Zalando SE'])
    expect((await send('/api/imports/paypal', 'POST', { accountId: acc.id, options, text, lines: [4] })).status).toBe(400)
    expect(await post('/api/imports/paypal', { accountId: acc.id, options, text, lines: [2] }, 200)).toEqual({ updated: 1 })
    const after = await $fetch<Txn[]>(`/api/transactions?accountId=${acc.id}&month=2026-12`, { headers })
    expect(after).toHaveLength(2)
    expect(after.find(x => x.id === bank.id)).toMatchObject({ description: 'Hostinger International', note: 'Paypal Europe S.a.r.l. · 1055/PAYPAL', categoryId: cats[0]!.id, categorySource: 'rule' })
  })

  it('rejects oversized text and foreign accounts', async () => {
    const acc = (await $fetch<Account[]>('/api/accounts', { headers }))[0]!
    const big = 'x'.repeat(6 * 1024 * 1024)
    expect((await send('/api/imports/preview', 'POST', { accountId: acc.id, options: bankOptions, text: big })).status).toBe(413)
    expect((await send('/api/imports', 'POST', { accountId: acc.id, templateId: null, fileName: 'a.csv', options: bankOptions, text: big, lines: [1] })).status).toBe(413)
    expect((await send('/api/imports', 'POST', { accountId: foreignAccountId, templateId: null, fileName: 'a.csv', options: bankOptions, text: '', lines: [1] })).status).toBe(404)
    expect(await $fetch(`/api/imports?accountId=${foreignAccountId}`, { headers })).toEqual([])
  })
})
