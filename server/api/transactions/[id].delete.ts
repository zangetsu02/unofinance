import { and, eq, inArray, isNotNull, or } from 'drizzle-orm'
import { transactions, transfers } from '../../database/schema'

export default defineEventHandler(async (event) => {
  const txn = await getOwnedTxn(event, getRouterParam(event, 'id') ?? '')
  const user = await requireUser(event)
  await useDB().transaction(async (tx) => {
    // A counterpart generated for this transaction's transfer goes with it.
    const generated = await tx.select({ id: transfers.generatedTxnId }).from(transfers).where(and(
      eq(transfers.userId, user.id), isNotNull(transfers.generatedTxnId), or(eq(transfers.outTxnId, txn.id), eq(transfers.inTxnId, txn.id))))
    const ids = [txn.id, ...generated.map(g => g.id!)]
    await tx.delete(transactions).where(and(eq(transactions.userId, user.id), inArray(transactions.id, ids)))
  })
  setResponseStatus(event, 204)
  return null
})
