// Cross-task flows: import + transfers + bills + jars through the real API (Review Focus 2 and 5).
import { rmSync } from 'node:fs'
import { $fetch, fetch, setup } from '@nuxt/test-utils/e2e'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { env, login, seedDir } from './helpers'
import type { Account, Category, ImportTemplateOptions, Txn } from '../../shared/personal-types'

const { dir, url } = await seedDir()

const options: ImportTemplateOptions = {
  delimiter: ';', skipRows: 0, hasHeader: true, numberFormat: 'comma', dateFormat: 'DD/MM/YYYY', sign: 'signed',
  columns: { date: 0, description: 1, amount: 2 }
}
const text = [
  'Data;Descrizione;Importo',
  '05/10/2026;NETFLIX;-12,99',
  '05/11/2026;NETFLIX;-12,99',
  '05/12/2026;NETFLIX;-12,99',
  '10/12/2026;Prelievo ATM;-200,00',
  '11/12/2026;Grosso acquisto;-500,00'
].join('\n')

describe('personal flows across import, transfers, bills and jars', async () => {
  afterAll(() => rmSync(dir, { recursive: true, force: true }))
  await setup({ env: env(url) })
  let headers: Record<string, string> = {}
  beforeAll(async () => { headers = { cookie: `${await login()}; uf-locale=it` } })

  const call = async <T>(path: string, method: string, body: unknown, status: number) => {
    const res = await fetch(path, { method, headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify(body) })
    expect(res.status, `${method} ${path}`).toBe(status)
    return (status === 204 ? null : await res.json()) as T
  }
  const accountsById = async () => new Map((await $fetch<Account[]>('/api/accounts', { headers })).map(a => [a.id, a]))

  it('undoing an import removes its rows, transfers, generated cash row and bill links, and restores balances', async () => {
    const checking = await call<Account>('/api/accounts', 'POST', { name: 'Conto', kind: 'checking', openingCents: 100000 }, 201)
    const cash = await call<Account>('/api/accounts', 'POST', { name: 'Contanti', kind: 'cash', openingCents: 0 }, 201)
    await call('/api/jars/' + (await call<{ id: string }>('/api/jars', 'POST', { accountId: checking.id, name: 'Vacanze' }, 201)).id + '/moves', 'POST', { amountCents: 60000, movedOn: '2026-12-01' }, 201)
    const bill = await call<{ id: string }>('/api/bills', 'POST', {
      name: 'Netflix', kind: 'subscription', amountCents: 1299, dueDay: 5, accountId: checking.id, startOn: '2026-10-05', matchKey: 'NETFLIX'
    }, 201)

    // Review Focus 5: the import drops the balance below the jar, and still succeeds.
    const result = await call<{ import: { id: string }, created: number, matchedBills: number }>('/api/imports', 'POST', {
      accountId: checking.id, templateId: null, fileName: 'dicembre.csv', options, text, lines: [2, 3, 4, 5, 6]
    }, 201)
    expect(result.created).toBe(5)
    expect(result.matchedBills).toBe(3)
    let accounts = await accountsById()
    expect(accounts.get(checking.id)!.balanceCents).toBe(100000 - 3897 - 20000 - 50000)
    expect(accounts.get(checking.id)!.overAllocated).toBe(true)

    const rows = await $fetch<Txn[]>('/api/transactions', { headers, query: { accountId: checking.id, month: '2026-12' } })
    const withdrawal = rows.find(t => t.description === 'Prelievo ATM')!
    const purchase = rows.find(t => t.description === 'Grosso acquisto')!
    const category = (await $fetch<Category[]>('/api/categories', { headers })).find(c => c.kind === 'expense')!
    await call(`/api/transactions/${purchase.id}`, 'PATCH', { categoryId: category.id }, 200)
    await call('/api/transfers', 'POST', { txnId: withdrawal.id, accountId: cash.id }, 201)
    expect((await accountsById()).get(cash.id)!.balanceCents).toBe(20000)

    await call(`/api/imports/${result.import.id}`, 'DELETE', undefined, 204)

    accounts = await accountsById()
    expect(accounts.get(checking.id)!.balanceCents).toBe(100000)
    expect(accounts.get(checking.id)!.overAllocated).toBe(false)
    expect(accounts.get(cash.id)!.balanceCents).toBe(0)
    for (const month of ['2026-10', '2026-11', '2026-12']) {
      expect(await $fetch<Txn[]>('/api/transactions', { headers, query: { month } })).toEqual([])
    }
    expect(await $fetch('/api/transfers', { headers })).toEqual([])
    const bills = await $fetch<{ thisMonth: { bill: { id: string }, status: string }[] }>('/api/bills', { headers })
    expect(bills.thisMonth.find(b => b.bill.id === bill.id)?.status).not.toBe('paid')
  })

  it('deleting an account also removes the cash counterpart generated on another account', async () => {
    const checking = await call<Account>('/api/accounts', 'POST', { name: 'Da chiudere', kind: 'checking', openingCents: 50000 }, 201)
    const cash = await call<Account>('/api/accounts', 'POST', { name: 'Portafoglio', kind: 'cash', openingCents: 0 }, 201)
    const withdrawal = await call<Txn>('/api/transactions', 'POST', { accountId: checking.id, bookedOn: '2026-12-20', amountCents: -10000, description: 'Prelievo' }, 201)
    await call('/api/transfers', 'POST', { txnId: withdrawal.id, accountId: cash.id }, 201)
    expect((await accountsById()).get(cash.id)!.balanceCents).toBe(10000)

    await call(`/api/accounts/${checking.id}`, 'DELETE', undefined, 204)

    expect((await accountsById()).get(cash.id)!.balanceCents).toBe(0)
    expect(await $fetch<Txn[]>('/api/transactions', { headers, query: { accountId: cash.id, month: '2026-12' } })).toEqual([])
  })
})
