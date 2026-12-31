import { rmSync } from 'node:fs'
import { $fetch, fetch, setup } from '@nuxt/test-utils/e2e'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { env, login, seedDir } from './helpers'
import { addMonths } from '../../shared/project-math'
import type { Account, Bill, Jar, Txn } from '../../shared/personal-types'

const { dir, url, foreignAccountId } = await seedDir({ foreignPersonal: true })

const now = new Date()
const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

describe('personal jars and bills', async () => {
  afterAll(() => rmSync(dir, { recursive: true, force: true }))
  await setup({ env: env(url) })
  let headers: Record<string, string> = {}
  beforeAll(async () => { headers = { cookie: `${await login()}; uf-locale=it` } })

  const send = async (path: string, method: string, body?: unknown) =>
    fetch(path, { method, headers: { ...headers, 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) })
  const post = async <T>(path: string, body: unknown) => {
    const res = await send(path, 'POST', body)
    expect(res.status).toBe(201)
    return await res.json() as T
  }
  const account = async (id: string) => (await $fetch<Account[]>('/api/accounts', { headers })).find(a => a.id === id)!
  const jar = async (id: string) => (await $fetch<Jar[]>('/api/jars', { headers })).find(j => j.id === id)!

  it('requires a session', async () => {
    for (const path of ['/api/jars', '/api/bills', '/api/reports/month', '/api/personal/summary']) expect((await fetch(path)).status).toBe(401)
  })

  it('keeps jar money within the account balance', async () => {
    const acc = await post<Account>('/api/accounts', { name: 'Conto', kind: 'checking', openingCents: 100000 })
    expect((await send('/api/jars', 'POST', { accountId: foreignAccountId, name: 'X' })).status).toBe(404)
    expect((await send('/api/jars', 'POST', { accountId: acc.id, name: '' })).status).toBe(400)
    const j = await post<Jar>('/api/jars', { accountId: acc.id, name: 'Vacanze', targetCents: 200000, targetOn: '2027-07-01' })
    expect(j).toMatchObject({ accountId: acc.id, name: 'Vacanze', targetCents: 200000, targetOn: '2027-07-01', balanceCents: 0 })

    const dep = await post<Jar>(`/api/jars/${j.id}/moves`, { amountCents: 60000, movedOn: today })
    expect(dep.balanceCents).toBe(60000)
    const over = await send(`/api/jars/${j.id}/moves`, 'POST', { amountCents: 50000, movedOn: today })
    expect([over.status, (await over.json()).statusMessage]).toEqual([400, 'Jar exceeds available balance'])
    expect((await jar(j.id)).balanceCents).toBe(60000)
    const low = await send(`/api/jars/${j.id}/moves`, 'POST', { amountCents: -70000, movedOn: today })
    expect([low.status, (await low.json()).statusMessage]).toEqual([400, 'Jar balance too low'])
    expect(await account(acc.id)).toMatchObject({ balanceCents: 100000, allocatedCents: 60000, availableCents: 40000, overAllocated: false })

    // shortcut: the plan's case is a CSV import of −50000; a manual movement exercises the same balance path.
    await post<Txn>('/api/transactions', { accountId: acc.id, bookedOn: today, amountCents: -50000, description: 'Spesa grossa' })
    expect(await account(acc.id)).toMatchObject({ balanceCents: 50000, allocatedCents: 60000, availableCents: -10000, overAllocated: true })

    const withdraw = await post<Jar>(`/api/jars/${j.id}/moves`, { amountCents: -20000, movedOn: today, note: 'anticipo' })
    expect(withdraw.balanceCents).toBe(40000)
    expect((await account(acc.id)).overAllocated).toBe(false)

    const patched = await send(`/api/jars/${j.id}`, 'PATCH', { name: 'Estate', targetCents: null })
    expect(await patched.json()).toMatchObject({ name: 'Estate', targetCents: null, targetOn: '2027-07-01', balanceCents: 40000 })
    expect((await send(`/api/jars/${j.id}`, 'PATCH', { targetCents: 0 })).status).toBe(400)
    expect((await send(`/api/jars/${j.id}/moves/not-a-uuid`, 'DELETE')).status).toBe(404)
    expect((await send(`/api/jars/${j.id}`, 'DELETE')).status).toBe(204)
    expect(await account(acc.id)).toMatchObject({ allocatedCents: 0 })
    expect((await send(`/api/jars/${j.id}/moves`, 'POST', { amountCents: 1, movedOn: today })).status).toBe(404)
  })

  it('creates a jar with money already in a bank box without changing what is available', async () => {
    const acc = await post<Account>('/api/accounts', { name: 'Box', kind: 'checking', openingCents: 10000 })
    const j = await post<Jar>('/api/jars', { accountId: acc.id, name: 'Box', inBoxCents: 250000 })
    expect(j.balanceCents).toBe(250000)
    expect(await account(acc.id)).toMatchObject({ openingCents: 260000, balanceCents: 260000, allocatedCents: 250000, availableCents: 10000 })
    expect((await send('/api/jars', 'POST', { accountId: acc.id, name: 'X', inBoxCents: -1 })).status).toBe(400)
  })

  it('refuses deleting a move that would break the jar', async () => {
    const acc = await post<Account>('/api/accounts', { name: 'Mosse', kind: 'deposit', openingCents: 1000 })
    const j = await post<Jar>('/api/jars', { accountId: acc.id, name: 'J' })
    await post<Jar>(`/api/jars/${j.id}/moves`, { amountCents: 800, movedOn: today })
    await post<Jar>(`/api/jars/${j.id}/moves`, { amountCents: -500, movedOn: today })
    const moves = await $fetch<{ id: string, amountCents: number }[]>(`/api/jars/${j.id}/moves`, { headers })
    const deposit = moves.find(m => m.amountCents === 800)!
    const withdrawal = moves.find(m => m.amountCents === -500)!
    expect((await send(`/api/jars/${j.id}/moves/${deposit.id}`, 'DELETE')).status).toBe(400)
    expect((await send(`/api/jars/${j.id}/moves/${withdrawal.id}`, 'DELETE')).status).toBe(204)
    expect((await jar(j.id)).balanceCents).toBe(800)
  })

  it('detects, dismisses and confirms bills', async () => {
    const acc = await post<Account>('/api/accounts', { name: 'Bollette', kind: 'checking' })
    const rows = async (description: string, cents: number) => {
      const out: Txn[] = []
      for (const n of [-2, -1, 0]) out.push(await post<Txn>('/api/transactions', { accountId: acc.id, bookedOn: addMonths(today, n), amountCents: cents, description: `${description} ${n + 10}` }))
      return out
    }
    const netflix = await rows('NETFLIX.COM', -1399)
    await rows('SPOTIFY AB', -1099)

    const detected = await $fetch<Bill[]>('/api/bills/detect', { method: 'POST', headers })
    expect(detected.map(b => b.matchKey).sort()).toEqual(['NETFLIXCOM', 'SPOTIFY AB'])
    const nf = detected.find(b => b.matchKey === 'NETFLIXCOM')!
    expect(nf).toMatchObject({ status: 'proposed', kind: 'subscription', amountCents: 1399, amountMode: 'fixed', accountId: acc.id })
    expect(await $fetch<Bill[]>('/api/bills/detect', { method: 'POST', headers })).toEqual([])

    const spotify = detected.find(b => b.matchKey === 'SPOTIFY AB')!
    expect((await (await send(`/api/bills/${spotify.id}`, 'PATCH', { status: 'dismissed' })).json()).status).toBe('dismissed')
    expect(await $fetch<Bill[]>('/api/bills/detect', { method: 'POST', headers })).toEqual([])

    const view = await $fetch<{ proposed: Bill[] }>('/api/bills', { headers })
    expect(view.proposed.map(b => b.id)).toEqual([nf.id])

    expect((await (await send(`/api/bills/${nf.id}`, 'PATCH', { status: 'active' })).json()).status).toBe('active')
    const linked = await $fetch<Txn[]>(`/api/transactions?accountId=${acc.id}&month=${today.slice(0, 7)}`, { headers })
    expect(linked.find(t => t.id === netflix[2]!.id)!.billId).toBe(nf.id)
    for (const t of netflix.slice(0, 2)) {
      const [m] = await $fetch<Txn[]>(`/api/transactions?accountId=${acc.id}&month=${t.bookedOn.slice(0, 7)}`, { headers }).then(l => l.filter(x => x.id === t.id))
      expect(m!.billId).toBe(nf.id)
    }
    const after = await $fetch<{ proposed: Bill[], thisMonth: { bill: Bill, status: string }[], subscriptionsMonthlyCents: number }>('/api/bills', { headers })
    expect(after.proposed).toEqual([])
    expect(after.thisMonth).toEqual([{ bill: expect.objectContaining({ id: nf.id }), status: 'paid' }])
    expect(after.subscriptionsMonthlyCents).toBe(1399)
  })

  it('creates a bill by hand, also from a movement', async () => {
    const acc = await post<Account>('/api/accounts', { name: 'Mano', kind: 'checking' })
    const rent = await post<Txn>('/api/transactions', { accountId: acc.id, bookedOn: '2026-11-05', amountCents: -80000, description: 'AFFITTO NOV 2026' })
    const fromTxn = await post<Bill>('/api/bills', { fromTxnId: rent.id })
    expect(fromTxn).toMatchObject({ name: 'AFFITTO NOV 2026', kind: 'bill', amountCents: 80000, dueDay: 5, accountId: acc.id, startOn: '2026-11-05', matchKey: 'AFFITTO NOV', status: 'active' })
    expect((await $fetch<Txn[]>(`/api/transactions?accountId=${acc.id}&month=2026-11`, { headers }))[0]!.billId).toBe(fromTxn.id)
    const named = await post<Bill>('/api/bills', { fromTxnId: rent.id, name: 'Affitto', endMode: 'count', endCount: 12 })
    expect(named).toMatchObject({ name: 'Affitto', endMode: 'count', endCount: 12 })

    const gym = await post<Bill>('/api/bills', { name: 'Palestra', kind: 'subscription', amountCents: 4000, dueDay: 31, accountId: acc.id, startOn: '2026-01-01', matchKey: 'PALESTRA' })
    expect(gym).toMatchObject({ amountMode: 'fixed', endMode: 'never', categoryId: null, status: 'active' })
    expect((await send('/api/bills', 'POST', { name: 'X', kind: 'bill', amountCents: 0, dueDay: 1, accountId: acc.id, startOn: '2026-01-01', matchKey: 'X' })).status).toBe(400)
    expect((await send('/api/bills', 'POST', { name: 'X', kind: 'bill', amountCents: 1, dueDay: 1, accountId: foreignAccountId, startOn: '2026-01-01', matchKey: 'X' })).status).toBe(404)
    const edited = await send(`/api/bills/${gym.id}`, 'PATCH', { amountCents: 4500, endMode: 'date', endOn: '2027-01-01' })
    expect(await edited.json()).toMatchObject({ name: 'Palestra', amountCents: 4500, endMode: 'date', endOn: '2027-01-01' })
    expect((await send(`/api/bills/${gym.id}`, 'PATCH', { endMode: 'date', endOn: '2025-01-01' })).status).toBe(400)
    expect((await send(`/api/bills/${fromTxn.id}`, 'DELETE')).status).toBe(204)
    expect((await $fetch<Txn[]>(`/api/transactions?accountId=${acc.id}&month=2026-11`, { headers }))[0]!.billId).toBeNull()
    expect((await send(`/api/bills/${fromTxn.id}`, 'DELETE')).status).toBe(404)
  })
})
