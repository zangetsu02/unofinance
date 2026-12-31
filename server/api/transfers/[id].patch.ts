import { and, eq, inArray } from 'drizzle-orm'
import { transactions, transfers } from '../../database/schema'

// Confirm (or relabel) a pending/confirmed transfer, or reject a pending one: the rejected row stays so the pair is never proposed again.
export default defineEventHandler(async (event) => {
  const transfer = await getOwnedTransfer(event, getRouterParam(event, 'id') ?? '')
  const user = await requireUser(event)
  const input = await readInput(event, transferPatchInput, 'Invalid transfer')
  if (transfer.status === 'rejected') throw createError({ statusCode: 409, statusMessage: 'Transfer was rejected' })
  if (input.status === 'rejected' && transfer.status === 'confirmed') throw createError({ statusCode: 409, statusMessage: 'Transfer is confirmed' })
  await useDB().transaction(async (tx) => {
    await tx.update(transfers).set({ status: input.status, ...(input.kind && { kind: input.kind }) })
      .where(and(eq(transfers.id, transfer.id), eq(transfers.userId, user.id)))
    if (input.status === 'confirmed') {
      await tx.update(transactions).set({ categoryId: null, categorySource: null })
        .where(and(eq(transactions.userId, user.id), inArray(transactions.id, [transfer.out.id, transfer.in.id])))
    }
  })
  return (await loadTransfers(user.id, eq(transfers.id, transfer.id)))[0]!
})
