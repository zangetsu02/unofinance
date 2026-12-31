import { rmSync } from 'node:fs'
import { $fetch, fetch, setup } from '@nuxt/test-utils/e2e'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { v7 as uuidv7 } from 'uuid'
import { env, login, seedDir } from './helpers'
import { closeDB, createDB } from '../../server/utils/db'
import { accounts, categories, transactions, transfers, user } from '../../server/database/schema'
import { fingerprint, monthReport, topExpenses, trend } from '../../shared/ledger'
import type { Category, MonthReport, TrendPoint, Txn } from '../../shared/personal-types'

const { dir, url } = await seedDir({ foreignPersonal: true })
const MONTH = '2026-10'

// Seeded before the server opens the single-process PGlite dir; transfers have no API yet in this task.
const ids = { checking: uuidv7(), card: uuidv7(), food: uuidv7(), dining: uuidv7(), salary: uuidv7() }
{
  const db = createDB(url)
  const [me] = await db.select().from(user).where(eq(user.email, 'me@uno.it'))
  const userId = me!.id
  await db.insert(accounts).values([
    { id: ids.checking, userId, name: 'Conto', kind: 'checking', openingCents: 0 },
    { id: ids.card, userId, name: 'Carta', kind: 'card', openingCents: 0 }
  ])
  await db.insert(categories).values([
    { id: ids.food, userId, name: 'Cibo', kind: 'expense' },
    { id: ids.dining, userId, name: 'Ristoranti', kind: 'expense', parentId: ids.food },
    { id: ids.salary, userId, name: 'Stipendio', kind: 'income' }
  ])
  const txn = (accountId: string, bookedOn: string, amountCents: number, description: string, categoryId: string | null = null) => {
    const id = uuidv7()
    return { id, userId, accountId, bookedOn, amountCents, description, categoryId, origin: 'manual', fingerprint: fingerprint(bookedOn, amountCents, description) }
  }
  const rows = [
    txn(ids.checking, `${MONTH}-01`, 250000, 'STIPENDIO', ids.salary),
    txn(ids.checking, `${MONTH}-03`, -8000, 'CENA', ids.dining),
    txn(ids.checking, `${MONTH}-10`, 4000, 'RIMBORSO CENA', ids.dining), // refund lowers dining spending
    txn(ids.checking, `${MONTH}-12`, -3000, 'MERCATO', ids.food),
    txn(ids.checking, `${MONTH}-15`, -1500, 'EDICOLA'),
    txn(ids.checking, '2026-09-12', -6000, 'MERCATO', ids.food),
    txn(ids.checking, '2026-07-12', -3000, 'MERCATO', ids.food),
    // confirmed card payment: both sides vanish from reports
    txn(ids.checking, `${MONTH}-20`, -50000, 'SALDO CARTA'),
    txn(ids.card, `${MONTH}-20`, 50000, 'PAGAMENTO CARTA'),
    // pending transfer: still counted
    txn(ids.checking, `${MONTH}-25`, -20000, 'GIRO'),
    txn(ids.card, `${MONTH}-26`, 20000, 'GIRO')
  ]
  await db.insert(transactions).values(rows)
  await db.insert(transfers).values([
    { id: uuidv7(), userId, kind: 'card_payment', status: 'confirmed', outTxnId: rows[7]!.id, inTxnId: rows[8]!.id },
    { id: uuidv7(), userId, kind: 'card_payment', status: 'pending', outTxnId: rows[9]!.id, inTxnId: rows[10]!.id }
  ])
  await closeDB(db)
}

describe('personal reports', async () => {
  afterAll(() => rmSync(dir, { recursive: true, force: true }))
  await setup({ env: env(url) })
  let headers: Record<string, string> = {}
  beforeAll(async () => { headers = { cookie: `${await login()}; uf-locale=it` } })
  const get = <T>(path: string) => $fetch<T>(path, { headers })
  const all = async () => (await Promise.all(['2026-07', '2026-08', '2026-09', MONTH].map(m => get<Txn[]>(`/api/transactions?month=${m}`)))).flat()

  it('reports a month with the same numbers as monthReport', async () => {
    const [txns, cats] = [await all(), await get<Category[]>('/api/categories')]
    const report = await get<MonthReport>(`/api/reports/month?month=${MONTH}`)
    expect(report).toEqual(monthReport(txns, cats, MONTH))
    expect(report).toMatchObject({ incomeCents: 250000 + 20000, spendingCents: 8000 - 4000 + 3000 + 1500 + 20000 })
    const food = report.categories.find(c => c.categoryId === ids.food)!
    expect(food).toMatchObject({ spendingCents: 7000, previousCents: 6000, avg3Cents: 3000 })
    expect(food.children).toEqual([expect.objectContaining({ categoryId: ids.dining, spendingCents: 4000 })])
  })

  it('reports the trend and the top expenses', async () => {
    const [txns, cats] = [await all(), await get<Category[]>('/api/categories')]
    const points = await get<TrendPoint[]>(`/api/reports/trend?month=${MONTH}`)
    expect(points).toEqual(trend(txns, cats, MONTH))
    expect(points.map(p => p.month)).toEqual(['2026-05', '2026-06', '2026-07', '2026-08', '2026-09', MONTH])
    expect(await get(`/api/reports/trend?month=${MONTH}&categoryId=${ids.food}`)).toEqual(trend(txns, cats, MONTH, ids.food))
    const top = await get<Txn[]>(`/api/reports/top?from=${MONTH}-01&to=${MONTH}-31`)
    expect(top).toEqual(topExpenses(txns, `${MONTH}-01`, `${MONTH}-31`))
    expect(top.map(t => t.amountCents)).toEqual([-20000, -8000, -3000, -1500])
  })

  it('rejects bad months and dates', async () => {
    for (const path of ['/api/reports/month?month=2026-13', '/api/reports/trend?month=26-01', '/api/reports/trend?categoryId=x',
      '/api/reports/top?from=2026-02-30', '/api/reports/top?from=2026-03-01&to=2026-02-01']) {
      expect([path, (await fetch(path, { headers })).status]).toEqual([path, 400])
    }
  })

  it('returns the whole dashboard summary in one request', async () => {
    const summary = await get<Record<string, unknown>>('/api/personal/summary')
    expect(Object.keys(summary).sort()).toEqual(['accounts', 'bills', 'jars', 'month', 'today', 'trend'])
    expect(summary.accounts).toHaveLength(2)
    expect((summary.month as MonthReport).month).toBe((summary.today as string).slice(0, 7))
    expect(summary.trend).toHaveLength(6)
    expect(Object.keys(summary.bills as object).sort()).toEqual(['next', 'overdue', 'subscriptionsMonthlyCents', 'subscriptionsYearlyCents', 'thisMonth'])
  })
})
