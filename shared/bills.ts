import type { Bill, BillMonthStatus, BillProposal } from './bill-types'
import { addMonths, monthOf } from './project-math'

// Structural subset of Task 1's Txn; the full Txn satisfies it.
export type BillTxn = {
  id: string, accountId: string, bookedOn: string, amountCents: number, description: string,
  billId: string | null, transfer: { status: 'pending' | 'confirmed' } | null
}

// TODO(integration): import from ./ledger once Task 1 lands
const norm = (s: string) => s.normalize('NFKD').replace(/\p{M}/gu, '').toUpperCase().replace(/\s+/g, ' ').trim()
// TODO(integration): import from ./ledger once Task 1 lands
const merchantKey = (s: string) =>
  norm(s).replace(/\d+|[*/.,:;#\-_()]/g, '').split(' ').filter(w => w.length >= 2).join(' ')
// TODO(integration): import from ./ledger once Task 1 lands
const isReported = (t: BillTxn) => t.transfer?.status !== 'confirmed'

const TOLERANCE = 0.075
const day = (date: string) => Number(date.slice(8, 10))
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000)
// Circular over 31, so day 30 and day 1 are 2 apart.
const dayGap = (a: number, b: number) => Math.min(Math.abs(a - b), 31 - Math.abs(a - b))
const nextMonth = (month: string) => monthOf(addMonths(`${month}-01`, 1))
const isOutflowBill = (b: Pick<Bill, 'kind'>) => b.kind !== 'income'

export function detectBills(txns: BillTxn[], bills: Bill[], today: string): BillProposal[] {
  const from = addMonths(today, -3)
  const known = new Set(bills.map(b => `${b.accountId}|${b.matchKey}`))
  const groups = new Map<string, BillTxn[]>()
  for (const t of txns) {
    if (t.bookedOn < from || t.bookedOn > today || t.billId !== null || !isReported(t)) continue
    const key = merchantKey(t.description)
    if (!key) continue
    const g = `${t.accountId}|${key}|${t.amountCents < 0 ? 'out' : 'in'}`
    groups.set(g, [...(groups.get(g) ?? []), t])
  }
  const proposals: BillProposal[] = []
  for (const [g, rows] of groups) {
    const [accountId, matchKey, direction] = g.split('|') as [string, string, string]
    if (rows.length < 3 || known.has(`${accountId}|${matchKey}`)) continue
    rows.sort((a, b) => a.bookedOn.localeCompare(b.bookedOn))
    const amounts = rows.map(r => Math.abs(r.amountCents))
    const mean = amounts.reduce((a, b) => a + b) / amounts.length
    if (amounts.some(a => Math.abs(a - mean) > mean * TOLERANCE)) continue
    // Median on a circle: the row day with the smallest total gap to the others.
    const days = rows.map(r => day(r.bookedOn))
    const cost = (c: number) => days.reduce((s, d) => s + dayGap(c, d), 0)
    const dueDay = days.reduce((best, d) => (cost(d) < cost(best) ? d : best))
    if (days.some(d => dayGap(d, dueDay) > 4)) continue
    const newest = rows[rows.length - 1]!
    if (daysBetween(newest.bookedOn, today) > 45) continue
    const fixed = amounts.every(a => a === amounts[0])
    proposals.push({
      name: newest.description, kind: direction === 'in' ? 'income' : fixed ? 'subscription' : 'bill',
      amountCents: Math.round(mean), amountMode: fixed ? 'fixed' : 'average', dueDay, accountId,
      startOn: rows[0]!.bookedOn, endMode: 'never', matchKey, txnIds: rows.map(r => r.id)
    })
  }
  return proposals
}

export function billActiveIn(b: Bill, month: string): boolean {
  if (month < monthOf(b.startOn)) return false
  if (b.endMode === 'date' && b.endOn !== null) return month <= monthOf(b.endOn)
  if (b.endMode === 'count' && b.endCount !== null) return month <= monthOf(addMonths(b.startOn, b.endCount - 1))
  return true
}

export function matchBill(t: BillTxn, bills: Bill[], linked: { billId: string, bookedOn: string }[]): string | null {
  if (!isReported(t)) return null
  const key = merchantKey(t.description)
  const month = monthOf(t.bookedOn)
  const amount = Math.abs(t.amountCents)
  const match = bills.find(b => b.status === 'active' && b.accountId === t.accountId && b.matchKey === key
    && isOutflowBill(b) === t.amountCents < 0 && billActiveIn(b, month)
    && Math.abs(amount - b.amountCents) <= b.amountCents * TOLERANCE
    && !linked.some(l => l.billId === b.id && monthOf(l.bookedOn) === month))
  return match?.id ?? null
}

// Due date in the month, the due day clamped to the month end.
export const billDueOn = (b: Pick<Bill, 'dueDay'>, month: string) => addMonths(`${month}-${String(b.dueDay).padStart(2, '0')}`, 0)

export function billStatus(b: Bill, month: string, linked: BillTxn[], today: string): BillMonthStatus {
  if (linked.some(t => t.billId === b.id && monthOf(t.bookedOn) === month)) return 'paid'
  return billDueOn(b, month) < today ? 'overdue' : 'due'
}

export function billsView(bills: Bill[], txns: BillTxn[], today: string) {
  const month = monthOf(today)
  const next = nextMonth(month)
  const active = bills.filter(b => b.status === 'active')
  const linked = txns.filter(t => t.billId !== null)
  const current = active.filter(b => billActiveIn(b, month)).map(bill => ({ bill, status: billStatus(bill, month, linked, today) }))
  const subscriptionsMonthlyCents = current.filter(r => r.bill.kind === 'subscription').reduce((s, r) => s + r.bill.amountCents, 0)
  return {
    overdue: current.filter(r => r.status === 'overdue').map(r => r.bill),
    thisMonth: current.filter(r => r.status !== 'overdue'),
    next: active.filter(b => billActiveIn(b, next)),
    subscriptionsMonthlyCents,
    subscriptionsYearlyCents: subscriptionsMonthlyCents * 12
  }
}
