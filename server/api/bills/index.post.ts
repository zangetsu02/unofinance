import { and, eq, isNull } from 'drizzle-orm'
import { v7 as uuidv7 } from 'uuid'
import { bills, transactions } from '../../database/schema'
import { merchantKey, norm } from '../../../shared/ledger'

/** A bill by hand; with `fromTxnId` the movement prefills it (body fields win) and is linked to it. */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const raw = await readBody(event)
  const body = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {}
  const txn = typeof body.fromTxnId === 'string' ? await getOwnedTxn(event, body.fromTxnId) : null
  const prefill = txn && {
    name: txn.description, kind: txn.amountCents > 0 ? 'income' : 'bill', amountCents: Math.abs(txn.amountCents),
    dueDay: Number(txn.bookedOn.slice(8, 10)), accountId: txn.accountId, categoryId: txn.categoryId, startOn: txn.bookedOn,
    matchKey: merchantKey(txn.description) || norm(txn.description)
  }
  const parsed = billInput.safeParse({ ...prefill, ...body })
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: 'Invalid bill' })
  const input = parsed.data
  await getOwnedAccount(event, input.accountId)
  if (input.categoryId) await getOwnedCategory(event, input.categoryId)
  const row = await useDB().transaction(async (tx) => {
    const [r] = await tx.insert(bills).values({ ...input, id: uuidv7(), userId: user.id }).returning()
    if (txn) await tx.update(transactions).set({ billId: r!.id }).where(and(eq(transactions.userId, user.id), eq(transactions.id, txn.id), isNull(transactions.billId)))
    return r!
  })
  setResponseStatus(event, 201)
  return toBill(row)
})
