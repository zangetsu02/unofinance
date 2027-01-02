import type { H3Event } from 'h3'
import { and, asc, desc, eq, ilike, inArray, isNotNull, isNull, or, sql, type SQL, type SQLWrapper } from 'drizzle-orm'
import { v7 as uuidv7, validate as isUuid } from 'uuid'
import { accounts, bills, categories, jarMoves, jars, rules, transactions, transfers } from '../database/schema'
import { JAR_REFUSALS, type Account, type AccountKind, type Bill, type Category, type Jar, type Rule, type Txn } from '../../shared/personal-types'
import { isReported, matchRule, proposeTransfers } from '../../shared/ledger'
import { billsView, matchBill } from '../../shared/bills'
import { requireUser } from './auth'
import { useDB, type Database } from './db'

/** The database or an open transaction: every loader and writer below runs on either. */
export type Exec = Database | Parameters<Parameters<Database['transaction']>[0]>[0]

const notFound = () => createError({ statusCode: 404, statusMessage: 'Not Found' })

/** `sumCents` = sum of the account's transactions, `allocatedCents` = sum of its jars' moves. */
export const toAccount = (r: typeof accounts.$inferSelect, sumCents: number, allocatedCents: number): Account => {
  const balanceCents = r.openingCents + sumCents
  return {
    id: r.id, name: r.name, kind: r.kind as AccountKind, openingCents: r.openingCents,
    balanceCents, allocatedCents, availableCents: balanceCents - allocatedCents, overAllocated: allocatedCents > 0 && allocatedCents > balanceCents
  }
}

export const toTxn = (r: typeof transactions.$inferSelect, transfer: Txn['transfer'] = null): Txn => ({
  id: r.id, accountId: r.accountId, bookedOn: r.bookedOn, amountCents: r.amountCents, description: r.description, note: r.note,
  categoryId: r.categoryId, categorySource: r.categorySource as Txn['categorySource'], origin: r.origin as Txn['origin'],
  importId: r.importId, billId: r.billId, transfer, createdAt: r.createdAt.toISOString()
})

export const toCategory = (r: typeof categories.$inferSelect): Category => ({
  id: r.id, parentId: r.parentId, name: r.name, kind: r.kind as Category['kind'], color: r.color as Category['color'], icon: r.icon as Category['icon']
})

export const toRule = (r: typeof rules.$inferSelect): Rule => ({
  id: r.id, pattern: r.pattern, direction: r.direction as Rule['direction'], categoryId: r.categoryId, createdAt: r.createdAt.toISOString()
})

export const toBill = (r: typeof bills.$inferSelect): Bill => ({
  id: r.id, name: r.name, kind: r.kind as Bill['kind'], amountCents: r.amountCents, amountMode: r.amountMode as Bill['amountMode'],
  dueDay: r.dueDay, accountId: r.accountId, categoryId: r.categoryId, startOn: r.startOn, endMode: r.endMode as Bill['endMode'],
  endOn: r.endOn, endCount: r.endCount, matchKey: r.matchKey, status: r.status as Bill['status']
})

/** Accounts oldest first, with balance, jar allocation and availability. */
export async function loadAccounts(userId: string, db: Exec = useDB()): Promise<Account[]> {
  const [rows, sums, allocated] = await Promise.all([
    db.select().from(accounts).where(eq(accounts.userId, userId)).orderBy(asc(accounts.createdAt), asc(accounts.id)),
    db.select({ id: transactions.accountId, cents: sql<number>`sum(${transactions.amountCents})`.mapWith(Number) })
      .from(transactions).where(eq(transactions.userId, userId)).groupBy(transactions.accountId),
    db.select({ id: jars.accountId, cents: sql<number>`sum(${jarMoves.amountCents})`.mapWith(Number) })
      .from(jarMoves).innerJoin(jars, eq(jarMoves.jarId, jars.id)).where(eq(jarMoves.userId, userId)).groupBy(jars.accountId)
  ])
  const sum = new Map(sums.map(s => [s.id, s.cents]))
  const alloc = new Map(allocated.map(s => [s.id, s.cents]))
  return rows.map(r => toAccount(r, sum.get(r.id) ?? 0, alloc.get(r.id) ?? 0))
}

/** Transactions newest first, each with its pending or confirmed transfer (rejected pairs are not links). */
export async function loadTxns(userId: string, where?: SQL, db: Exec = useDB()): Promise<Txn[]> {
  const [rows, links] = await Promise.all([
    db.select().from(transactions).where(and(eq(transactions.userId, userId), where))
      .orderBy(desc(transactions.bookedOn), desc(transactions.createdAt), desc(transactions.position), desc(transactions.id)),
    db.select().from(transfers).where(and(eq(transfers.userId, userId), inArray(transfers.status, ['pending', 'confirmed'])))
  ])
  const byTxn = new Map<string, NonNullable<Txn['transfer']>>()
  for (const l of links) {
    const t = { id: l.id, kind: l.kind as 'transfer' | 'card_payment', status: l.status as 'pending' | 'confirmed' }
    byTxn.set(l.outTxnId, t)
    byTxn.set(l.inTxnId, t)
  }
  return rows.map(r => toTxn(r, byTxn.get(r.id) ?? null))
}

/** The account's movements still named after PayPal: the ones a PayPal export can name. */
export const loadPaypalTxns = (userId: string, accountId: string, db: Exec = useDB()) =>
  loadTxns(userId, and(eq(transactions.accountId, accountId), ilike(transactions.description, '%paypal%')), db)

/** Categories in creation order (uuidv7), so seeded parents come before their children. */
export const loadCategories = async (userId: string, db: Exec = useDB()): Promise<Category[]> =>
  (await db.select().from(categories).where(eq(categories.userId, userId)).orderBy(asc(categories.id))).map(toCategory)

/** Rules newest first. */
export const loadRules = async (userId: string, db: Exec = useDB()): Promise<Rule[]> =>
  (await db.select().from(rules).where(eq(rules.userId, userId)).orderBy(desc(rules.createdAt), desc(rules.id))).map(toRule)

export async function loadLedger(userId: string, db: Exec = useDB()): Promise<{ accounts: Account[], txns: Txn[], categories: Category[], rules: Rule[] }> {
  const [a, t, c, r] = await Promise.all([loadAccounts(userId, db), loadTxns(userId, undefined, db), loadCategories(userId, db), loadRules(userId, db)])
  return { accounts: a, txns: t, categories: c, rules: r }
}

/** 404 when missing, owned by someone else, or id is not a uuid. */
export async function getOwnedAccount(event: H3Event, id: string): Promise<Account> {
  const user = await requireUser(event)
  const account = isUuid(id) ? (await loadAccounts(user.id)).find(a => a.id === id) : undefined
  if (!account) throw notFound()
  return account
}

/** 404 when missing, owned by someone else, or id is not a uuid. */
export async function getOwnedTxn(event: H3Event, id: string): Promise<Txn> {
  const user = await requireUser(event)
  const [txn] = isUuid(id) ? await loadTxns(user.id, eq(transactions.id, id)) : []
  if (!txn) throw notFound()
  return txn
}

/** 404 when missing, owned by someone else, or id is not a uuid. */
export async function getOwnedCategory(event: H3Event, id: string): Promise<Category> {
  const user = await requireUser(event)
  const row = isUuid(id) ? await useDB().query.categories.findFirst({ where: and(eq(categories.id, id), eq(categories.userId, user.id)) }) : undefined
  if (!row) throw notFound()
  return toCategory(row)
}

/**
 * Categorizes uncategorized transactions (all of the user's, or only `txnIds`) with `matchRule`,
 * skipping those in a confirmed transfer; sets `categorySource: 'rule'`. Returns how many were updated.
 */
export async function applyRules(userId: string, txnIds?: string[], db: Exec = useDB()): Promise<number> {
  if (txnIds?.length === 0) return 0
  const ruleList = await loadRules(userId, db)
  if (!ruleList.length) return 0
  const txns = await loadTxns(userId, and(isNull(transactions.categoryId), txnIds && inArray(transactions.id, txnIds)), db)
  const byCategory = new Map<string, string[]>()
  for (const t of txns) {
    const rule = isReported(t) ? matchRule(t, ruleList) : null
    if (rule) byCategory.set(rule.categoryId, [...byCategory.get(rule.categoryId) ?? [], t.id])
  }
  for (const [categoryId, ids] of byCategory) {
    await db.update(transactions).set({ categoryId, categorySource: 'rule' })
      .where(and(eq(transactions.userId, userId), inArray(transactions.id, ids)))
  }
  return [...byCategory.values()].reduce((n, ids) => n + ids.length, 0)
}

/** Runs `proposeTransfers` over all the user's transactions and stores the result as `pending` transfers. Returns how many were stored. */
export async function storeTransferProposals(userId: string, db: Exec = useDB()): Promise<number> {
  const [txns, kinds, rejected] = await Promise.all([
    loadTxns(userId, undefined, db),
    db.select({ id: accounts.id, kind: accounts.kind }).from(accounts).where(eq(accounts.userId, userId)),
    db.select({ out: transfers.outTxnId, in: transfers.inTxnId }).from(transfers).where(and(eq(transfers.userId, userId), eq(transfers.status, 'rejected')))
  ])
  const proposals = proposeTransfers(txns, kinds.map(k => ({ id: k.id, kind: k.kind as AccountKind })), rejected.map(r => [r.out, r.in]))
  if (!proposals.length) return 0
  const stored = await db.insert(transfers)
    .values(proposals.map(p => ({ id: uuidv7(), userId, kind: p.kind, status: 'pending', outTxnId: p.outId, inTxnId: p.inId })))
    .onConflictDoNothing().returning({ id: transfers.id })
  return stored.length
}

/** Links each of `txnIds` not yet linked to the active bill `matchBill` picks. Returns how many were linked. */
export async function linkBills(userId: string, txnIds: string[], db: Exec = useDB()): Promise<number> {
  if (!txnIds.length) return 0
  const active = (await db.select().from(bills).where(and(eq(bills.userId, userId), eq(bills.status, 'active')))).map(toBill)
  if (!active.length) return 0
  const linked = (await db.select({ billId: transactions.billId, bookedOn: transactions.bookedOn }).from(transactions)
    .where(and(eq(transactions.userId, userId), isNotNull(transactions.billId)))) as { billId: string, bookedOn: string }[]
  const txns = await loadTxns(userId, and(inArray(transactions.id, txnIds), isNull(transactions.billId)), db)
  let n = 0
  for (const t of txns.reverse()) { // oldest first, so each month links its earliest payment
    const billId = matchBill(t, active, linked)
    if (!billId) continue
    await db.update(transactions).set({ billId }).where(and(eq(transactions.userId, userId), eq(transactions.id, t.id)))
    linked.push({ billId, bookedOn: t.bookedOn })
    n++
  }
  return n
}

type Transfer = import('../../shared/personal-types').Transfer

/** Transfers newest first, each with both its transactions. */
export async function loadTransfers(userId: string, where?: SQL, db: Exec = useDB()): Promise<Transfer[]> {
  const rows = await db.select().from(transfers).where(and(eq(transfers.userId, userId), where)).orderBy(desc(transfers.createdAt), desc(transfers.id))
  if (!rows.length) return []
  const txns = new Map((await loadTxns(userId, inArray(transactions.id, rows.flatMap(r => [r.outTxnId, r.inTxnId])), db)).map(t => [t.id, t]))
  return rows.map(r => ({
    id: r.id, kind: r.kind as Transfer['kind'], status: r.status as Transfer['status'],
    out: txns.get(r.outTxnId)!, in: txns.get(r.inTxnId)!, generated: r.generatedTxnId !== null
  }))
}

/** 404 when missing, owned by someone else, or id is not a uuid. */
export async function getOwnedTransfer(event: H3Event, id: string): Promise<Transfer & { generatedTxnId: string | null }> {
  const user = await requireUser(event)
  const row = isUuid(id) ? await useDB().query.transfers.findFirst({ where: and(eq(transfers.id, id), eq(transfers.userId, user.id)) }) : undefined
  if (!row) throw notFound()
  return { ...(await loadTransfers(user.id, eq(transfers.id, id)))[0]!, generatedTxnId: row.generatedTxnId }
}

/** Jars oldest first, each with the sum of its moves; `where` narrows the jar rows. */
export async function loadJars(userId: string, where?: SQL, db: Exec = useDB()): Promise<Jar[]> {
  const [rows, sums] = await Promise.all([
    db.select().from(jars).where(and(eq(jars.userId, userId), where)).orderBy(asc(jars.createdAt), asc(jars.id)),
    db.select({ id: jarMoves.jarId, cents: sql<number>`sum(${jarMoves.amountCents})`.mapWith(Number) })
      .from(jarMoves).where(eq(jarMoves.userId, userId)).groupBy(jarMoves.jarId)
  ])
  const sum = new Map(sums.map(s => [s.id, s.cents]))
  return rows.map(r => ({ id: r.id, accountId: r.accountId, name: r.name, targetCents: r.targetCents, targetOn: r.targetOn, balanceCents: sum.get(r.id) ?? 0 }))
}

/** 404 when missing, owned by someone else, or id is not a uuid. */
export async function getOwnedJar(event: H3Event, id: string): Promise<Jar> {
  const user = await requireUser(event)
  const [jar] = isUuid(id) ? await loadJars(user.id, eq(jars.id, id)) : []
  if (!jar) throw notFound()
  return jar
}

/**
 * Throws 400 unless moving `deltaCents` into `jar` keeps the jar at zero or more and, for money going in,
 * the account's allocated sum within its balance. Runs inside the transaction that writes the move.
 */
export async function checkJarMove(userId: string, jar: Jar, deltaCents: number, db: Exec): Promise<void> {
  const [current] = await loadJars(userId, eq(jars.id, jar.id), db)
  if (current!.balanceCents + deltaCents < 0) throw createError({ statusCode: 400, statusMessage: JAR_REFUSALS.balanceTooLow })
  const account = (await loadAccounts(userId, db)).find(a => a.id === jar.accountId)!
  if (deltaCents > 0 && account.allocatedCents + deltaCents > account.balanceCents) {
    throw createError({ statusCode: 400, statusMessage: JAR_REFUSALS.exceedsAvailable })
  }
}

/** The user's bills, oldest first. */
export const loadBills = async (userId: string, db: Exec = useDB()): Promise<Bill[]> =>
  (await db.select().from(bills).where(eq(bills.userId, userId)).orderBy(asc(bills.createdAt), asc(bills.id))).map(toBill)

/** 404 when missing, owned by someone else, or id is not a uuid. */
export async function getOwnedBill(event: H3Event, id: string): Promise<Bill> {
  const user = await requireUser(event)
  const row = isUuid(id) ? await useDB().query.bills.findFirst({ where: and(eq(bills.id, id), eq(bills.userId, user.id)) }) : undefined
  if (!row) throw notFound()
  return toBill(row)
}

/** `billsView` for `today` plus the proposals waiting for a decision: the shape of `GET /api/bills`. */
export async function loadBillsView(userId: string, today: string) {
  const [list, linked] = await Promise.all([loadBills(userId), loadTxns(userId, isNotNull(transactions.billId))])
  return { ...billsView(list, linked, today), proposed: list.filter(b => b.status === 'proposed') }
}

/**
 * Ids of the counterparts the app generated (cash/card pairing) for transfers touching `txnIds`.
 * Collect them before deleting those transactions: the cascade drops the transfer and would orphan its counterpart.
 */
export async function generatedCounterparts(userId: string, txnIds: SQLWrapper | string[], db: Exec): Promise<string[]> {
  const rows = await db.select({ id: transfers.generatedTxnId }).from(transfers).where(and(
    eq(transfers.userId, userId), isNotNull(transfers.generatedTxnId),
    or(inArray(transfers.outTxnId, txnIds), inArray(transfers.inTxnId, txnIds))))
  return rows.map(r => r.id!)
}
