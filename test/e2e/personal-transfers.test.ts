import { rmSync } from 'node:fs'
import { $fetch, fetch, setup } from '@nuxt/test-utils/e2e'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { env, login, seedDir } from './helpers'
import type { Account, Category, Transfer, Txn } from '../../shared/personal-types'

const { dir, url, foreignTxnId } = await seedDir({ foreignPersonal: true })

describe('personal transfers', async () => {
  afterAll(() => rmSync(dir, { recursive: true, force: true }))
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
  const account = (name: string, kind: Account['kind']) => post<Account>('/api/accounts', { name, kind })
  const txn = (accountId: string, bookedOn: string, amountCents: number, description = 'Giroconto') =>
    post<Txn>('/api/transactions', { accountId, bookedOn, amountCents, description })
  const get = async (t: Txn) => (await $fetch<Txn[]>(`/api/transactions?accountId=${t.accountId}&month=${t.bookedOn.slice(0, 7)}`, { headers })).find(x => x.id === t.id)
  const balance = async (id: string) => (await $fetch<Account[]>('/api/accounts', { headers })).find(a => a.id === id)!.balanceCents
  const list = (status = '') => $fetch<Transfer[]>(`/api/transfers${status && `?status=${status}`}`, { headers })

  it('requires a session', async () => {
    expect((await fetch('/api/transfers')).status).toBe(401)
    expect((await fetch('/api/transfers', { method: 'POST' })).status).toBe(401)
  })

  it('proposes, confirms and clears categories; pending keeps them', async () => {
    const altro = (await $fetch<Category[]>('/api/categories', { headers })).find(c => c.name === 'Altro')!
    const checking = await account('Corrente', 'checking')
    const savings = await account('Risparmi', 'deposit')
    const out = await txn(checking.id, '2026-03-01', -50000)
    await send(`/api/transactions/${out.id}`, 'PATCH', { categoryId: altro.id })
    const inn = await txn(savings.id, '2026-03-03', 50000)
    expect(inn.transfer).toMatchObject({ kind: 'transfer', status: 'pending' })

    const pending = await list('pending')
    expect(pending).toHaveLength(1)
    expect(pending[0]).toMatchObject({ kind: 'transfer', status: 'pending', generated: false, out: { id: out.id, categoryId: altro.id }, in: { id: inn.id } })
    expect(await get(out)).toMatchObject({ categoryId: altro.id, transfer: { status: 'pending' } })

    // Amount and date are locked while in a transfer; other edits are not.
    expect((await send(`/api/transactions/${out.id}`, 'PATCH', { amountCents: -40000 })).status).toBe(409)
    expect((await send(`/api/transactions/${out.id}`, 'PATCH', { bookedOn: '2026-03-02' })).status).toBe(409)
    expect((await send(`/api/transactions/${out.id}`, 'PATCH', { amountCents: -50000, bookedOn: '2026-03-01', note: 'ok' })).status).toBe(200)

    const confirmed = await send(`/api/transfers/${pending[0]!.id}`, 'PATCH', { status: 'confirmed' })
    expect(confirmed.status).toBe(200)
    expect(await confirmed.json()).toMatchObject({ status: 'confirmed', out: { categoryId: null, categorySource: null } })
    expect(await get(out)).toMatchObject({ categoryId: null, transfer: { status: 'confirmed' } })
    expect(await get(inn)).toMatchObject({ categoryId: null, transfer: { status: 'confirmed' } })
    expect(await list('pending')).toEqual([])
    expect((await list('confirmed')).map(t => t.id)).toEqual([pending[0]!.id])
    expect((await send('/api/transfers?status=rejected', 'GET')).status).toBe(400)

    // A confirmed transfer can't be categorized nor re-dated.
    expect((await send(`/api/transactions/${out.id}`, 'PATCH', { categoryId: altro.id })).status).toBe(400)
    expect((await send('/api/transactions/bulk', 'PATCH', { ids: [inn.id], categoryId: altro.id })).status).toBe(400)
    expect((await send(`/api/transactions/${inn.id}`, 'PATCH', { bookedOn: '2026-03-04' })).status).toBe(409)
    expect((await send(`/api/transactions/${inn.id}`, 'PATCH', { description: 'Giroconto risparmi' })).status).toBe(200)

    // Unlinking frees both rows.
    expect((await send(`/api/transfers/${pending[0]!.id}`, 'DELETE')).status).toBe(204)
    expect((await get(out))!.transfer).toBeNull()
    expect(await get(inn)).toBeDefined()
  })

  it('never proposes a rejected pair again', async () => {
    const a = await account('A', 'checking')
    const b = await account('B', 'deposit')
    const out = await txn(a.id, '2026-04-10', -7777)
    const inn = await txn(b.id, '2026-04-11', 7777)
    const id = inn.transfer!.id
    const rejected = await send(`/api/transfers/${id}`, 'PATCH', { status: 'rejected' })
    expect(await rejected.json()).toMatchObject({ status: 'rejected' })
    expect((await list()).some(t => t.id === id)).toBe(false)
    expect((await get(out))!.transfer).toBeNull()
    await txn(a.id, '2026-04-12', -1, 'Altro movimento') // runs the proposal again
    expect((await get(out))!.transfer).toBeNull()
    expect((await send(`/api/transfers/${id}`, 'PATCH', { status: 'confirmed' })).status).toBe(409)
    // An explicit manual pair still wins over the rejection.
    expect(await post<Transfer>('/api/transfers', { outId: out.id, inId: inn.id })).toMatchObject({ id, status: 'confirmed' })
  })

  it('creates the counterpart on a cash or card account', async () => {
    const checking = await account('Banca', 'checking')
    const cash = await account('Contanti', 'cash')
    const card = await account('Carta', 'card')
    const deposit = await account('Deposito', 'deposit')
    const withdrawal = await txn(checking.id, '2026-05-02', -20000, 'Prelievo ATM')
    expect((await send('/api/transfers', 'POST', { txnId: withdrawal.id, accountId: deposit.id })).status).toBe(400)
    expect((await send('/api/transfers', 'POST', { txnId: withdrawal.id, accountId: checking.id })).status).toBe(400)

    const t = await post<Transfer>('/api/transfers', { txnId: withdrawal.id, accountId: cash.id })
    expect(t).toMatchObject({ kind: 'transfer', status: 'confirmed', generated: true, out: { id: withdrawal.id },
      in: { accountId: cash.id, amountCents: 20000, bookedOn: '2026-05-02', description: 'Prelievo ATM', origin: 'manual' } })
    expect(await balance(cash.id)).toBe(20000)
    expect((await send('/api/transfers', 'POST', { txnId: withdrawal.id, accountId: card.id })).status).toBe(409)

    expect((await send(`/api/transfers/${t.id}`, 'DELETE')).status).toBe(204)
    expect(await balance(cash.id)).toBe(0)
    expect(await get(t.in)).toBeUndefined()
    expect((await get(withdrawal))!.transfer).toBeNull()

    const payment = await post<Transfer>('/api/transfers', { txnId: withdrawal.id, accountId: card.id })
    expect(payment).toMatchObject({ kind: 'card_payment', in: { accountId: card.id, amountCents: 20000 } })
    // Deleting the original also removes the generated counterpart.
    expect((await send(`/api/transactions/${withdrawal.id}`, 'DELETE')).status).toBe(204)
    expect(await balance(card.id)).toBe(0)
  })

  it('pairs by hand within 30 days, once', async () => {
    const a = await account('Uno', 'checking')
    const b = await account('Due', 'card')
    const out = await txn(a.id, '2026-06-01', -3333)
    const far = await txn(b.id, '2026-07-02', 3333)
    const near = await txn(b.id, '2026-07-01', 3333)
    const other = await txn(b.id, '2026-06-02', 4444)
    const same = await txn(a.id, '2026-06-02', 3333)
    expect(near.transfer).toBeNull() // 30 days is beyond the automatic window
    expect((await send('/api/transfers', 'POST', { outId: out.id, inId: far.id })).status).toBe(400)
    expect((await send('/api/transfers', 'POST', { outId: out.id, inId: other.id })).status).toBe(400)
    expect((await send('/api/transfers', 'POST', { outId: out.id, inId: same.id })).status).toBe(400)
    expect((await send('/api/transfers', 'POST', { outId: near.id, inId: out.id })).status).toBe(400)
    expect((await send('/api/transfers', 'POST', { outId: out.id, inId: near.id, kind: 'wire' })).status).toBe(400)
    const t = await post<Transfer>('/api/transfers', { outId: out.id, inId: near.id })
    expect(t).toMatchObject({ kind: 'card_payment', status: 'confirmed', generated: false })
    const again = await txn(a.id, '2026-06-20', -3333)
    expect((await send('/api/transfers', 'POST', { outId: again.id, inId: near.id })).status).toBe(409)
    const relabeled = await send(`/api/transfers/${t.id}`, 'PATCH', { status: 'confirmed', kind: 'transfer' })
    expect(await relabeled.json()).toMatchObject({ kind: 'transfer' })
    expect((await send(`/api/transfers/${t.id}`, 'PATCH', { status: 'rejected' })).status).toBe(409)
  })

  it('hides other users\' rows', async () => {
    const a = await account('Mio', 'checking')
    const mine = await txn(a.id, '2026-08-01', -700)
    const cases: [string, string, unknown?][] = [
      ['/api/transfers', 'POST', { outId: mine.id, inId: foreignTxnId }],
      ['/api/transfers', 'POST', { txnId: foreignTxnId, accountId: a.id }],
      [`/api/transfers/${mine.id}`, 'PATCH', { status: 'confirmed' }],
      [`/api/transfers/${mine.id}`, 'DELETE'],
      ['/api/transfers/not-a-uuid', 'DELETE']
    ]
    for (const [path, method, body] of cases) expect([path, method, (await send(path, method, body)).status]).toEqual([path, method, 404])
  })
})
