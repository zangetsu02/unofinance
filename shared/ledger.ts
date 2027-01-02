import { addMonths, daysBetween, monthOf } from './project-math'
import type { Account, AccountKind, Category, CategorySpending, MonthReport, ParsedRow, Rule, TransferKind, TransferProposal, TrendPoint, Txn } from './personal-types'

/** NFKD, no diacritics, uppercase, single spaces. */
export const norm = (s: string) => s.normalize('NFKD').replace(/\p{M}/gu, '').toUpperCase().replace(/\s+/g, ' ').trim()

// shortcut: token heuristic, upgrade to per-bank cleanup patterns if real CSVs give noisy keys
export const merchantKey = (s: string) =>
  norm(s).replace(/\d+/g, '').replace(/[*/.,:;#\-_()]/g, '').split(' ').filter(w => w.length >= 2).join(' ')

export const fingerprint = (bookedOn: string, amountCents: number, description: string) => `${bookedOn}|${amountCents}|${norm(description)}`

/** Chronological rank of each row in file order: banks export newest first or oldest first, and the dates tell which. */
export function chronoPositions(rows: Pick<ParsedRow, 'bookedOn'>[]): number[] {
  // A one-day file has no dates to tell; most banks export newest first.
  const newestFirst = rows.length > 1 && rows[0]!.bookedOn >= rows[rows.length - 1]!.bookedOn
  return rows.map((_, i) => newestFirst ? rows.length - 1 - i : i)
}

/** A file row is a duplicate while the account still has an unmatched copy of its fingerprint (multiset). */
export function markDuplicates(rows: ParsedRow[], existing: string[]): boolean[] {
  const left = new Map<string, number>()
  for (const f of existing) left.set(f, (left.get(f) ?? 0) + 1)
  return rows.map((r) => {
    const n = left.get(r.fingerprint) ?? 0
    if (n > 0) left.set(r.fingerprint, n - 1)
    return n > 0
  })
}

/**
 * Longest matching pattern wins, then the newest rule. The description is tried first; the note only when nothing
 * matches it, so a bank's generic line ("PAYPAL *PAGA IN 3 RATE") can still be told apart by what the note says.
 */
export function matchRule(t: { amountCents: number, description: string, note?: string | null }, rules: Rule[]): Rule | null {
  const direction = t.amountCents < 0 ? 'out' : 'in'
  const best = (text: string) => {
    let found: Rule | null = null
    for (const r of rules) {
      const p = norm(r.pattern)
      if (!p || r.direction !== direction || !text.includes(p)) continue
      const bp = found ? norm(found.pattern).length : -1
      if (p.length > bp || (p.length === bp && r.createdAt > found!.createdAt)) found = r
    }
    return found
  }
  return best(norm(t.description)) ?? (t.note ? best(norm(t.note)) : null)
}

const dayGap = (a: string, b: string) => Math.abs(daysBetween(a, b))
const byDate = (a: Txn, b: Txn) => a.bookedOn.localeCompare(b.bookedOn) || a.createdAt.localeCompare(b.createdAt)

/** Display name per category id: a child reads "Parent › Child". */
export function categoryLabels(categories: Category[]): Map<string, string> {
  const byId = new Map(categories.map(c => [c.id, c]))
  return new Map(categories.map((c) => {
    const parent = c.parentId ? byId.get(c.parentId) : undefined
    return [c.id, parent ? `${parent.name} › ${c.name}` : c.name]
  }))
}

/** A pair touching a card account is the card's monthly payment; anything else is a plain transfer. */
export const transferKindFor = (a?: AccountKind, b?: AccountKind): TransferKind => (a === 'card' || b === 'card' ? 'card_payment' : 'transfer')

/** Greedy: each outflow by date takes the free inflow with the smallest date gap, ties by older createdAt. */
export function proposeTransfers(txns: Txn[], accounts: Pick<Account, 'id' | 'kind'>[], rejected: [string, string][], maxDays = 4): TransferProposal[] {
  const kind = new Map(accounts.map(a => [a.id, a.kind]))
  const no = new Set(rejected.flatMap(([a, b]) => [`${a}|${b}`, `${b}|${a}`]))
  const free = txns.filter(t => t.transfer === null)
  const inflows = free.filter(t => t.amountCents > 0).sort(byDate)
  const used = new Set<string>()
  const out: TransferProposal[] = []
  for (const o of free.filter(t => t.amountCents < 0).sort(byDate)) {
    let best: Txn | null = null
    for (const i of inflows) {
      if (used.has(i.id) || i.amountCents !== -o.amountCents || i.accountId === o.accountId || no.has(`${o.id}|${i.id}`)) continue
      const gap = dayGap(o.bookedOn, i.bookedOn)
      if (gap <= maxDays && (!best || gap < dayGap(o.bookedOn, best.bookedOn))) best = i // inflows are sorted, so ties keep the older
    }
    if (!best) continue
    used.add(best.id)
    out.push({ outId: o.id, inId: best.id, kind: transferKindFor(kind.get(o.accountId), kind.get(best.accountId)) })
  }
  return out
}

/**
 * The opening balance that makes the account's available amount equal what the bank shows today. Box money the
 * bank keeps aside is in the app's jars, so "available" on both sides excludes it.
 */
export const openingForAvailable = (account: Pick<Account, 'openingCents' | 'availableCents'>, bankAvailableCents: number) =>
  account.openingCents + bankAvailableCents - account.availableCents

export const PAYPAL = /paypal/i

/**
 * Pairs each named payment of a PayPal export with the account's own "PayPal" movement of the same amount, closest
 * date first, at most `maxDays` apart. Rows without a merchant (PayPal topping itself up from the bank) or naming
 * PayPal itself are not payments to name and are left out; named payments with no movement to pair are `unmatched`.
 */
export function matchPaypal(rows: ParsedRow[], txns: Txn[], maxDays = 4): { matched: { row: ParsedRow, txn: Txn }[], unmatched: ParsedRow[] } {
  const candidates = txns.filter(t => PAYPAL.test(t.description)).sort(byDate)
  const used = new Set<string>()
  const matched: { row: ParsedRow, txn: Txn }[] = []
  const unmatched: ParsedRow[] = []
  for (const row of rows.filter(r => r.description && !PAYPAL.test(r.description)).sort((a, b) => a.bookedOn.localeCompare(b.bookedOn))) {
    let best: Txn | null = null
    for (const t of candidates) {
      if (used.has(t.id) || t.amountCents !== row.amountCents) continue
      const gap = dayGap(row.bookedOn, t.bookedOn)
      if (gap <= maxDays && (!best || gap < dayGap(row.bookedOn, best.bookedOn))) best = t
    }
    if (best) {
      used.add(best.id)
      matched.push({ row, txn: best })
    } else unmatched.push(row)
  }
  return { matched, unmatched }
}

// Some banks leave the description empty and put the merchant in the note.
export const txnTitle = (t: { description: string, note?: string | null }) => t.description.trim() || t.note?.trim() || ''
// A movement in a transfer waits on the transfer, not on a category: it shows one only when it already has it.
export const showsCategory = (t: { categoryId: string | null, transfer: { status: string } | null }) => !t.transfer || (t.transfer.status === 'pending' && t.categoryId !== null)

export const isReported = (t: { transfer: { status: string } | null }) => t.transfer?.status !== 'confirmed'

// Where a reported transaction counts: the top-level category kind decides, uncategorized goes by sign.
type Bucket = { top: string | null, leaf: string | null, income: boolean }
function bucketer(categories: Category[]) {
  const byId = new Map(categories.map(c => [c.id, c]))
  return (t: Txn): Bucket => {
    const c = t.categoryId === null ? undefined : byId.get(t.categoryId)
    if (!c) return { top: null, leaf: null, income: t.amountCents > 0 }
    const top = c.parentId === null ? c : byId.get(c.parentId) ?? c
    return { top: top.id, leaf: c.id, income: top.kind === 'income' }
  }
}

function totals(txns: Txn[], bucket: (t: Txn) => Bucket, month: string) {
  let incomeCents = 0
  let spendingCents = 0
  const spend = new Map<string | null, number>()
  const add = (k: string | null, v: number) => spend.set(k, (spend.get(k) ?? 0) + v)
  for (const t of txns) {
    if (!isReported(t) || monthOf(t.bookedOn) !== month) continue
    const b = bucket(t)
    if (b.income) { incomeCents += t.amountCents; continue }
    spendingCents -= t.amountCents
    add(b.top, -t.amountCents)
    if (b.leaf !== b.top) add(b.leaf, -t.amountCents)
  }
  return { incomeCents, spendingCents, spend }
}

/** Spending per expense category (children rolled into their parent), against last month and the mean of the 3 before. */
export function monthReport(txns: Txn[], categories: Category[], month: string): MonthReport {
  const bucket = bucketer(categories)
  const [now, ...before] = [0, -1, -2, -3].map(n => totals(txns, bucket, monthOf(addMonths(`${month}-01`, n))))
  const line = (categoryId: string | null, name: string, children: CategorySpending[]): CategorySpending => ({
    categoryId, name, children,
    spendingCents: now!.spend.get(categoryId) ?? 0,
    previousCents: before[0]!.spend.get(categoryId) ?? 0,
    avg3Cents: Math.round(before.reduce((s, m) => s + (m.spend.get(categoryId) ?? 0), 0) / 3) || 0
  })
  const shown = (c: CategorySpending) => c.spendingCents !== 0 || c.previousCents !== 0 || c.avg3Cents !== 0
  const bySpending = (a: CategorySpending, b: CategorySpending) => b.spendingCents - a.spendingCents
  const tops = categories.filter(c => c.parentId === null && c.kind === 'expense').map(c => line(c.id, c.name,
    categories.filter(k => k.parentId === c.id).map(k => line(k.id, k.name, [])).filter(shown).sort(bySpending)))
  const rows = [...tops, line(null, '', [])].filter(shown).sort(bySpending)
  return { month, incomeCents: now!.incomeCents, spendingCents: now!.spendingCents, categories: rows }
}

/** Income and spending for the 6 months ending with `endMonth`, optionally only one category and its children. */
export function trend(txns: Txn[], categories: Category[], endMonth: string, categoryId?: string): TrendPoint[] {
  const bucket = bucketer(categories)
  const only = categoryId === undefined ? txns : txns.filter(t => t.categoryId !== null && [bucket(t).top, bucket(t).leaf].includes(categoryId))
  return [-5, -4, -3, -2, -1, 0].map((n) => {
    const month = monthOf(addMonths(`${endMonth}-01`, n))
    const { incomeCents, spendingCents } = totals(only, bucket, month)
    return { month, incomeCents, spendingCents }
  })
}

/** The `n` largest reported outflows booked between `from` and `to`, inclusive. */
export const topExpenses = (txns: Txn[], from: string, to: string, n = 10): Txn[] =>
  txns.filter(t => t.amountCents < 0 && isReported(t) && t.bookedOn >= from && t.bookedOn <= to)
    .sort((a, b) => a.amountCents - b.amountCents).slice(0, n)
