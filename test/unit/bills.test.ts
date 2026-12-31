import { describe, expect, it } from 'vitest'
import { billActiveIn, billDueOn, billStatus, billsView, detectBills, matchBill, type BillTxn } from '../../shared/bills'
import type { Bill } from '../../shared/personal-types'

const today = '2026-12-26'
let seq = 0
const txn = (bookedOn: string, amountCents: number, description = 'NETFLIX.COM 123', o: Partial<BillTxn> = {}): BillTxn =>
  ({ id: `t${++seq}`, accountId: 'a1', bookedOn, amountCents, description, billId: null, transfer: null, ...o })
const bill = (o: Partial<Bill> = {}): Bill => ({
  id: 'b1', name: 'Netflix', kind: 'subscription', amountCents: 1299, amountMode: 'fixed', dueDay: 3, accountId: 'a1',
  categoryId: null, startOn: '2026-01-03', endMode: 'never', endOn: null, endCount: null, matchKey: 'NETFLIXCOM',
  status: 'active', ...o
})
const monthly = (days: [string, string, string], amounts: number[], description?: string, o?: Partial<BillTxn>) =>
  days.map((d, i) => txn(d, amounts[i]!, description, o))

describe('detectBills', () => {
  it('proposes a fixed subscription', () => {
    const rows = monthly(['2026-10-03', '2026-11-03', '2026-12-03'], [-1299, -1299, -1299], 'NETFLIX.COM 123')
    rows[2]!.description = 'NETFLIX.COM 999'
    expect(detectBills(rows, [], today)).toEqual([{
      name: 'NETFLIX.COM 999', kind: 'subscription', amountCents: 1299, amountMode: 'fixed', dueDay: 3, accountId: 'a1',
      startOn: '2026-10-03', endMode: 'never', matchKey: 'NETFLIXCOM', txnIds: rows.map(r => r.id)
    }])
  })

  it('proposes an average bill within 7.5% of the mean', () => {
    const rows = monthly(['2026-10-10', '2026-11-10', '2026-12-10'], [-8000, -8400, -7700], 'ENEL ENERGIA')
    expect(detectBills(rows, [], today)).toMatchObject([{ kind: 'bill', amountMode: 'average', amountCents: 8033, dueDay: 10 }])
    expect(detectBills([...rows, txn('2026-12-11', -9500, 'ENEL ENERGIA')], [], today)).toEqual([])
  })

  it('compares days circularly', () => {
    const rows = monthly(['2026-10-30', '2026-12-01', '2026-11-29'], [-500, -500, -500])
    expect(detectBills(rows, [], today)).toMatchObject([{ dueDay: 30 }])
    expect(detectBills(monthly(['2026-10-05', '2026-11-20', '2026-12-28'], [-500, -500, -500]), [], today)).toEqual([])
  })

  it('needs 3 rows, a recent one and an inclusive 3-month window', () => {
    expect(detectBills(monthly(['2026-10-03', '2026-11-03', '2026-12-03'], [-500, -500, -500]).slice(1), [], today)).toEqual([])
    expect(detectBills(monthly(['2026-10-08', '2026-10-09', '2026-11-10'], [-500, -500, -500]), [], today)).toEqual([])
    expect(detectBills(monthly(['2026-10-08', '2026-10-09', '2026-11-11'], [-500, -500, -500]), [], today)).toHaveLength(1)
    expect(detectBills(monthly(['2026-09-26', '2026-10-26', '2026-11-26'], [-500, -500, -500]), [], today)).toHaveLength(1)
    expect(detectBills(monthly(['2026-09-25', '2026-10-26', '2026-11-26'], [-500, -500, -500]), [], today)).toEqual([])
  })

  it('detects income', () => {
    const rows = monthly(['2026-10-27', '2026-11-27', '2026-12-24'], [250000, 250000, 250000], 'STIPENDIO ACME SRL')
    expect(detectBills(rows, [], today)).toMatchObject([{ kind: 'income', amountCents: 250000 }])
  })

  it('skips keys already known, linked rows and confirmed transfers', () => {
    const days: [string, string, string] = ['2026-10-03', '2026-11-03', '2026-12-03']
    const rows = monthly(days, [-1299, -1299, -1299])
    expect(detectBills(rows, [bill({ status: 'dismissed' })], today)).toEqual([])
    expect(detectBills(rows, [bill({ accountId: 'a2' })], today)).toHaveLength(1)
    expect(detectBills(monthly(days, [-1299, -1299, -1299], undefined, { transfer: { status: 'confirmed' } }), [], today)).toEqual([])
    expect(detectBills(monthly(days, [-1299, -1299, -1299], undefined, { transfer: { status: 'pending' } }), [], today)).toHaveLength(1)
    expect(detectBills(monthly(days, [-1299, -1299, -1299], undefined, { billId: 'b9' }), [], today)).toEqual([])
  })

  it('groups by account', () => {
    const days: [string, string, string] = ['2026-10-03', '2026-11-03', '2026-12-03']
    const rows = [...monthly(days, [-1299, -1299, -1299]), ...monthly(days, [-1299, -1299, -1299], undefined, { accountId: 'a2' })]
    expect(detectBills(rows, [], today).map(p => p.accountId).sort()).toEqual(['a1', 'a2'])
    expect(detectBills([...rows.slice(0, 2), rows[3]!], [], today)).toEqual([])
  })
})

describe('matchBill', () => {
  it('links within 7.5%, once per month, same direction', () => {
    expect(matchBill(txn('2026-12-03', -1350), [bill()], [])).toBe('b1')
    expect(matchBill(txn('2026-12-03', -1500), [bill()], [])).toBeNull()
    expect(matchBill(txn('2026-12-20', -1299), [bill()], [{ billId: 'b1', bookedOn: '2026-12-03' }])).toBeNull()
    expect(matchBill(txn('2026-12-20', -1299), [bill()], [{ billId: 'b1', bookedOn: '2026-11-03' }])).toBe('b1')
    expect(matchBill(txn('2026-12-03', 1299), [bill()], [])).toBeNull()
    expect(matchBill(txn('2026-12-03', 1299), [bill({ kind: 'income' })], [])).toBe('b1')
  })

  it('ignores inactive bills, other accounts and other keys', () => {
    expect(matchBill(txn('2026-12-03', -1299), [bill({ status: 'proposed' })], [])).toBeNull()
    expect(matchBill(txn('2026-12-03', -1299, 'NETFLIX.COM', { accountId: 'a2' }), [bill()], [])).toBeNull()
    expect(matchBill(txn('2026-12-03', -1299, 'SPOTIFY'), [bill()], [])).toBeNull()
  })
})

describe('bill status', () => {
  it('clamps the due day to the month end', () => {
    expect(billDueOn(bill({ dueDay: 31 }), '2026-02')).toBe('2026-02-28')
    expect(billDueOn(bill({ dueDay: 31 }), '2024-02')).toBe('2024-02-29')
  })

  it('is paid, overdue or due', () => {
    expect(billStatus(bill({ dueDay: 20 }), '2026-12', [], today)).toBe('overdue')
    expect(billStatus(bill({ dueDay: 28 }), '2026-12', [], today)).toBe('due')
    expect(billStatus(bill({ dueDay: 20 }), '2026-12', [txn('2026-12-21', -1299, 'X', { billId: 'b1' })], today)).toBe('paid')
    expect(billStatus(bill({ dueDay: 20 }), '2026-12', [txn('2026-11-21', -1299, 'X', { billId: 'b1' })], today)).toBe('overdue')
  })

  it('ends after endCount occurrences or at endOn', () => {
    const b = bill({ startOn: '2026-01-10', endMode: 'count', endCount: 3 })
    expect(['2025-12', '2026-01', '2026-03', '2026-04'].map(m => billActiveIn(b, m))).toEqual([false, true, true, false])
    const d = bill({ startOn: '2026-01-10', endMode: 'date', endOn: '2026-05-01' })
    expect(['2026-05', '2026-06'].map(m => billActiveIn(d, m))).toEqual([true, false])
  })
})

describe('billsView', () => {
  it('groups bills and totals subscriptions', () => {
    const bills = [
      bill({ id: 's1', dueDay: 3 }),
      bill({ id: 's2', amountCents: 999, dueDay: 28 }),
      bill({ id: 'e1', kind: 'bill', amountCents: 8000, dueDay: 10 }),
      bill({ id: 'p1', status: 'proposed', amountCents: 5000 }),
      bill({ id: 'x1', startOn: '2027-01-05', kind: 'bill' })
    ]
    const v = billsView(bills, [txn('2026-12-03', -1299, 'X', { billId: 's1' })], today)
    expect(v.overdue.map(b => b.id)).toEqual(['e1'])
    expect(v.thisMonth.map(r => [r.bill.id, r.status])).toEqual([['s1', 'paid'], ['s2', 'due']])
    expect(v.next.map(b => b.id)).toEqual(['s1', 's2', 'e1', 'x1'])
    expect(v.subscriptionsMonthlyCents).toBe(2298)
    expect(v.subscriptionsYearlyCents).toBe(27576)
  })
})
