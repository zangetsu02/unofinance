import { and, eq } from 'drizzle-orm'
import { transactions, transfers } from '../../database/schema'

// Unlinks: a generated counterpart is deleted (the transfer goes with it by FK cascade), otherwise just the transfer row.
export default defineEventHandler(async (event) => {
  const transfer = await getOwnedTransfer(event, getRouterParam(event, 'id') ?? '')
  const user = await requireUser(event)
  if (transfer.generatedTxnId) await useDB().delete(transactions).where(and(eq(transactions.id, transfer.generatedTxnId), eq(transactions.userId, user.id)))
  else await useDB().delete(transfers).where(and(eq(transfers.id, transfer.id), eq(transfers.userId, user.id)))
  setResponseStatus(event, 204)
  return null
})
