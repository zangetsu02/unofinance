import { rmSync } from 'node:fs'
import { $fetch, fetch, setup } from '@nuxt/test-utils/e2e'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { env, login, seedDir } from './helpers'
import { closeDB, createDB } from '../../server/utils/db'
import { accounts, categories, rules, transactions } from '../../server/database/schema'
import type { Account, Category, Rule, Txn } from '../../shared/personal-types'

const { dir, url, foreignAccountId, foreignTxnId, foreignCategoryId, foreignRuleId } = await seedDir({ foreignPersonal: true })

const now = new Date()
const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`

describe('personal ledger', async () => {
  // Registered before setup() so it runs after the server has released the single-process PGlite dir.
  afterAll(async () => {
    const db = createDB(url)
    try {
      expect((await db.select().from(accounts).where(eq(accounts.id, foreignAccountId)))[0]).toMatchObject({ name: 'Loro conto', openingCents: 5000 })
      expect((await db.select().from(transactions).where(eq(transactions.id, foreignTxnId)))[0]).toMatchObject({ amountCents: -700, categoryId: null })
      expect((await db.select().from(categories).where(eq(categories.id, foreignCategoryId)))[0]).toMatchObject({ name: 'Loro' })
      expect(await db.select().from(rules).where(eq(rules.id, foreignRuleId))).toHaveLength(1)
    } finally {
      await closeDB(db)
      rmSync(dir, { recursive: true, force: true })
    }
  })
  await setup({ env: env(url) })
  let headers: Record<string, string> = {}
  beforeAll(async () => { headers = { cookie: `${await login()}; uf-locale=it` } }) // sign-in is rate limited

  const send = async (path: string, method: string, body?: unknown) =>
    fetch(path, { method, headers: { ...headers, 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) })
  const post = async <T>(path: string, body: unknown) => {
    const res = await send(path, 'POST', body)
    expect(res.status).toBe(201)
    return await res.json() as T
  }
  const txns = (query = '') => $fetch<Txn[]>(`/api/transactions${query}`, { headers })

  it('requires a session', async () => {
    for (const path of ['/api/accounts', '/api/transactions', '/api/categories', '/api/rules']) expect((await fetch(path)).status).toBe(401)
  })

  it('seeds the default categories once, in the request locale', async () => {
    const first = await $fetch<Category[]>('/api/categories', { headers })
    expect(first.find(c => c.name === 'Spesa')).toMatchObject({ parentId: null, kind: 'expense' })
    const casa = first.find(c => c.name === 'Casa')!
    expect(first.filter(c => c.parentId === casa.id).map(c => c.name)).toEqual(['Affitto o mutuo', 'Bollette', 'Manutenzione'])
    expect(first.find(c => c.name === 'Stipendio')!.kind).toBe('income')
    expect(await $fetch<Category[]>('/api/categories', { headers })).toEqual(first)
  })

  it('computes balances, applies rules and keeps manual categories', async () => {
    const cats = await $fetch<Category[]>('/api/categories', { headers })
    const spesa = cats.find(c => c.name === 'Spesa')!
    const altro = cats.find(c => c.name === 'Altro')!

    expect((await send('/api/accounts', 'POST', { name: 'X', kind: 'wallet' })).status).toBe(400)
    const acc = await post<Account>('/api/accounts', { name: 'Conto', kind: 'checking', openingCents: 100000 })
    expect(acc).toMatchObject({ balanceCents: 100000, allocatedCents: 0, availableCents: 100000, overAllocated: false })
    // A card in debt with no jars has nothing set aside to warn about.
    expect(await post<Account>('/api/accounts', { name: 'Carta', kind: 'card', openingCents: -32050 })).toMatchObject({ balanceCents: -32050, overAllocated: false })
    const coffee = await post<Txn>('/api/transactions', { accountId: acc.id, bookedOn: `${ym}-01`, amountCents: -2500, description: 'Bar Roma' })
    expect(coffee).toMatchObject({ origin: 'manual', categoryId: null, transfer: null, importId: null })
    expect((await $fetch<Account[]>('/api/accounts', { headers })).find(a => a.id === acc.id)!.balanceCents).toBe(97500)
    expect((await send('/api/transactions', 'POST', { accountId: acc.id, bookedOn: `${ym}-01`, amountCents: 0, description: 'x' })).status).toBe(400)

    expect((await send('/api/rules', 'POST', { pattern: 'ESSELUNGA', direction: 'out', categoryId: foreignCategoryId })).status).toBe(404)
    const rule = await post<Rule>('/api/rules', { pattern: 'ESSELUNGA', direction: 'out', categoryId: spesa.id })
    expect((await $fetch<Rule[]>('/api/rules', { headers })).map(r => r.id)).toEqual([rule.id])
    const out = await post<Txn>('/api/transactions', { accountId: acc.id, bookedOn: `${ym}-02`, amountCents: -4210, description: 'PAGAMENTO ESSELUNGA MILANO' })
    expect(out).toMatchObject({ categoryId: spesa.id, categorySource: 'rule' })
    const inflow = await post<Txn>('/api/transactions', { accountId: acc.id, bookedOn: `${ym}-02`, amountCents: 990, description: 'PAGAMENTO ESSELUNGA MILANO' })
    expect(inflow.categoryId).toBeNull()

    const manual = await send(`/api/transactions/${out.id}`, 'PATCH', { categoryId: altro.id })
    expect(await manual.json()).toMatchObject({ categoryId: altro.id, categorySource: 'manual' })
    expect(await $fetch('/api/rules/apply', { method: 'POST', headers })).toEqual({ updated: 0 })
    expect((await txns()).find(t => t.id === out.id)!.categoryId).toBe(altro.id)

    // A rule added later fills older uncategorized rows.
    await post<Rule>('/api/rules', { pattern: 'bar roma', direction: 'out', categoryId: altro.id })
    expect(await $fetch('/api/rules/apply', { method: 'POST', headers })).toEqual({ updated: 1 })
    expect((await txns()).find(t => t.id === coffee.id)).toMatchObject({ categoryId: altro.id, categorySource: 'rule' })

    const bulk = await send('/api/transactions/bulk', 'PATCH', { ids: [coffee.id, inflow.id], categoryId: spesa.id })
    expect(await bulk.json()).toEqual({ updated: 2 })
    expect((await txns(`?categoryId=${spesa.id}`)).map(t => t.id).sort()).toEqual([coffee.id, inflow.id].sort())
    expect((await send('/api/transactions/bulk', 'PATCH', { ids: [coffee.id, foreignTxnId], categoryId: null })).status).toBe(404)
    expect((await send('/api/transactions/bulk', 'PATCH', { ids: [coffee.id], categoryId: null })).status).toBe(200)
    expect((await txns('?uncategorized=1')).map(t => t.id)).toEqual([coffee.id])

    const edited = await send(`/api/transactions/${coffee.id}`, 'PATCH', { amountCents: -3000, note: 'due caffè' })
    expect(await edited.json()).toMatchObject({ amountCents: -3000, note: 'due caffè', description: 'Bar Roma' })
    expect((await $fetch<Account[]>('/api/accounts', { headers })).find(a => a.id === acc.id)!.balanceCents).toBe(100000 - 3000 - 4210 + 990)
  })

  it('filters by account, month and text, newest first', async () => {
    const acc = await post<Account>('/api/accounts', { name: 'Filtri', kind: 'cash' })
    const old = await post<Txn>('/api/transactions', { accountId: acc.id, bookedOn: '2025-03-10', amountCents: -100, description: 'Edicola 100% carta' })
    const a = await post<Txn>('/api/transactions', { accountId: acc.id, bookedOn: `${ym}-03`, amountCents: -200, description: 'Panificio', note: 'pane' })
    const b = await post<Txn>('/api/transactions', { accountId: acc.id, bookedOn: `${ym}-05`, amountCents: -300, description: 'Farmacia' })
    expect((await txns(`?accountId=${acc.id}`)).map(t => t.id)).toEqual([b.id, a.id])
    expect((await txns(`?accountId=${acc.id}&month=2025-03`)).map(t => t.id)).toEqual([old.id])
    expect((await txns(`?accountId=${acc.id}&q=PANE`)).map(t => t.id)).toEqual([a.id])
    expect((await txns(`?accountId=${acc.id}&month=2025-03&q=100%25`)).map(t => t.id)).toEqual([old.id])
    expect((await txns(`?accountId=${acc.id}&q=%25`)).map(t => t.id)).toEqual([])
    expect((await send('/api/transactions?month=2026-13', 'GET')).status).toBe(400)
    expect(await txns(`?accountId=${foreignAccountId}&month=2026-01`)).toEqual([])
    expect((await send(`/api/transactions/${b.id}`, 'DELETE')).status).toBe(204)
    expect((await txns(`?accountId=${acc.id}`)).map(t => t.id)).toEqual([a.id])
  })

  it('proposes a transfer when a matching movement is created', async () => {
    const from = await post<Account>('/api/accounts', { name: 'Da', kind: 'checking' })
    const to = await post<Account>('/api/accounts', { name: 'A', kind: 'deposit' })
    const o = await post<Txn>('/api/transactions', { accountId: from.id, bookedOn: `${ym}-01`, amountCents: -123456, description: 'Giroconto' })
    expect(o.transfer).toBeNull()
    const i = await post<Txn>('/api/transactions', { accountId: to.id, bookedOn: `${ym}-03`, amountCents: 123456, description: 'Giroconto' })
    expect(i.transfer).toMatchObject({ kind: 'transfer', status: 'pending' })
    expect((await txns(`?accountId=${from.id}`))[0]!.transfer!.id).toBe(i.transfer!.id)
    // Both sides wait on the transfer, not on a category, so they are not in needs-review.
    const review = (await txns(`?uncategorized=1&month=${ym}`)).map(t => t.id)
    expect(review).not.toContain(o.id)
    expect(review).not.toContain(i.id)
  })

  it('manages categories', async () => {
    const cats = await $fetch<Category[]>('/api/categories', { headers })
    const casa = cats.find(c => c.name === 'Casa')!
    const bollette = cats.find(c => c.name === 'Bollette')!
    expect((await send(`/api/categories/${casa.id}`, 'DELETE')).status).toBe(409)
    expect((await send('/api/categories', 'POST', { name: 'Gas', kind: 'expense', parentId: bollette.id })).status).toBe(400)
    const gas = await post<Category>('/api/categories', { name: 'Gas', kind: 'income', parentId: casa.id })
    expect(gas).toMatchObject({ parentId: casa.id, kind: 'expense' })
    expect((await send(`/api/categories/${casa.id}`, 'PATCH', { name: 'Casa', kind: 'expense', parentId: gas.id })).status).toBe(400)
    const renamed = await send(`/api/categories/${gas.id}`, 'PATCH', { name: 'Luce e gas', kind: 'expense', parentId: casa.id })
    expect(await renamed.json()).toMatchObject({ name: 'Luce e gas', parentId: casa.id })

    const acc = await post<Account>('/api/accounts', { name: 'Cat', kind: 'cash' })
    await post<Rule>('/api/rules', { pattern: 'ENEL', direction: 'out', categoryId: gas.id })
    const t = await post<Txn>('/api/transactions', { accountId: acc.id, bookedOn: `${ym}-04`, amountCents: -5000, description: 'ENEL ENERGIA' })
    expect(t.categoryId).toBe(gas.id)
    expect((await send(`/api/categories/${gas.id}`, 'DELETE')).status).toBe(204)
    expect((await txns(`?accountId=${acc.id}`))[0]).toMatchObject({ categoryId: null, categorySource: null })
    expect((await $fetch<Rule[]>('/api/rules', { headers })).some(r => r.pattern === 'ENEL')).toBe(false)

    const deleted = await post<Rule>('/api/rules', { pattern: 'XX', direction: 'in', categoryId: casa.id })
    expect((await send(`/api/rules/${deleted.id}`, 'DELETE')).status).toBe(204)
    expect((await send(`/api/accounts/${acc.id}`, 'PATCH', { name: 'Contanti', kind: 'cash', openingCents: 100 })).status).toBe(200)
    expect((await $fetch<Account[]>('/api/accounts', { headers })).find(a => a.id === acc.id)).toMatchObject({ name: 'Contanti', balanceCents: -4900 })
    expect((await send(`/api/accounts/${acc.id}`, 'DELETE')).status).toBe(204)
    expect(await txns(`?accountId=${acc.id}`)).toEqual([])
  })

  it('hides other users\' rows', async () => {
    const cats = await $fetch<Category[]>('/api/categories', { headers })
    expect(cats.some(c => c.id === foreignCategoryId)).toBe(false)
    const acc = (await $fetch<Account[]>('/api/accounts', { headers }))[0]!
    const cases: [string, string, unknown?][] = [
      [`/api/accounts/${foreignAccountId}`, 'PATCH', { name: 'x', kind: 'cash' }],
      [`/api/accounts/${foreignAccountId}`, 'DELETE'],
      ['/api/accounts/not-a-uuid', 'DELETE'],
      ['/api/transactions', 'POST', { accountId: foreignAccountId, bookedOn: `${ym}-01`, amountCents: -1, description: 'x' }],
      [`/api/transactions/${foreignTxnId}`, 'PATCH', { note: 'x' }],
      [`/api/transactions/${foreignTxnId}`, 'DELETE'],
      [`/api/categories/${foreignCategoryId}`, 'PATCH', { name: 'x', kind: 'expense' }],
      [`/api/categories/${foreignCategoryId}`, 'DELETE'],
      ['/api/categories', 'POST', { name: 'x', kind: 'expense', parentId: foreignCategoryId }],
      [`/api/rules/${foreignRuleId}`, 'DELETE'],
      [`/api/transactions/${foreignTxnId}`, 'PATCH', { categoryId: null }]
    ]
    for (const [path, method, body] of cases) expect([path, method, (await send(path, method, body)).status]).toEqual([path, method, 404])
    const own = (await txns(`?accountId=${acc.id}`))[0]!
    expect((await send(`/api/transactions/${own.id}`, 'PATCH', { categoryId: foreignCategoryId })).status).toBe(404)
    // Only the own "Bar Roma" row left uncategorized above; the foreign ESSELUNGA row is checked in afterAll.
    expect(await $fetch('/api/rules/apply', { method: 'POST', headers })).toEqual({ updated: 1 })
  })
})
