import { and, eq, gte, ilike, inArray, isNull, lt, notInArray, or } from 'drizzle-orm'
import { categories, transactions, transfers } from '../../database/schema'
import { addMonths } from '../../../shared/project-math'

const inTransfer = (userId: string, side: typeof transfers.outTxnId | typeof transfers.inTxnId) => useDB().select({ id: side }).from(transfers)
  .where(and(eq(transfers.userId, userId), inArray(transfers.status, ['pending', 'confirmed'])))
const escapeLike = (s: string) => s.replace(/[\\%_]/g, c => `\\${c}`)

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const parsed = txnQuery.safeParse(getQuery(event))
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: 'Invalid query' })
  const { accountId, month = today().slice(0, 7), categoryId, uncategorized, q } = parsed.data
  const first = `${month}-01`
  const like = q ? `%${escapeLike(q)}%` : undefined
  return loadTxns(user.id, and(
    gte(transactions.bookedOn, first),
    lt(transactions.bookedOn, addMonths(first, 1)),
    accountId ? eq(transactions.accountId, accountId) : undefined,
    // A parent category also lists its children's transactions.
    categoryId
      ? inArray(transactions.categoryId, useDB().select({ id: categories.id }).from(categories)
          .where(and(eq(categories.userId, user.id), or(eq(categories.id, categoryId), eq(categories.parentId, categoryId)))))
      : undefined,
    uncategorized ? isNull(transactions.categoryId) : undefined,
    // A movement in a transfer, pending or confirmed, waits on the transfer, not on a category.
    uncategorized ? notInArray(transactions.id, inTransfer(user.id, transfers.outTxnId)) : undefined,
    uncategorized ? notInArray(transactions.id, inTransfer(user.id, transfers.inTxnId)) : undefined,
    like ? or(ilike(transactions.description, like), ilike(transactions.note, like)) : undefined
  ))
})
