import { and, eq, inArray } from 'drizzle-orm'
import { transactions } from '../../database/schema'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const input = await readInput(event, bulkCategoryInput, 'Invalid update')
  const ids = [...new Set(input.ids)]
  if (input.categoryId) await getOwnedCategory(event, input.categoryId)
  const txns = await loadTxns(user.id, inArray(transactions.id, ids))
  if (txns.length !== ids.length) throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  if (input.categoryId && txns.some(t => t.transfer?.status === 'confirmed')) {
    throw createError({ statusCode: 400, statusMessage: 'Transaction is in a confirmed transfer' })
  }
  const rows = await useDB().update(transactions)
    .set({ categoryId: input.categoryId, categorySource: input.categoryId ? 'manual' : null })
    .where(and(eq(transactions.userId, user.id), inArray(transactions.id, ids))).returning({ id: transactions.id })
  return { updated: rows.length }
})
