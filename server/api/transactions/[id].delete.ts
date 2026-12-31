import { and, eq, inArray } from 'drizzle-orm'
import { transactions } from '../../database/schema'

export default defineEventHandler(async (event) => {
  const txn = await getOwnedTxn(event, getRouterParam(event, 'id') ?? '')
  const user = await requireUser(event)
  await useDB().transaction(async (tx) => {
    const ids = [txn.id, ...await generatedCounterparts(user.id, [txn.id], tx)]
    await tx.delete(transactions).where(and(eq(transactions.userId, user.id), inArray(transactions.id, ids)))
  })
  setResponseStatus(event, 204)
  return null
})
