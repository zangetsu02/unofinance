import { and, eq, inArray, or } from 'drizzle-orm'
import { imports, transactions, transfers } from '../../database/schema'

/**
 * Undo: in one DB transaction deletes the generated counterparts of the transfers touching the import's
 * transactions, those transfers (rejected ones too, so a re-import may propose them again), then the transactions.
 */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const id = uuidParam(event, 'id')
  await useDB().transaction(async (tx) => {
    const own = and(eq(imports.id, id), eq(imports.userId, user.id))
    if (!(await tx.select({ id: imports.id }).from(imports).where(own)).length) throw createError({ statusCode: 404, statusMessage: 'Not Found' })
    const txnIds = tx.select({ id: transactions.id }).from(transactions).where(and(eq(transactions.userId, user.id), eq(transactions.importId, id)))
    const touching = await tx.select({ id: transfers.id, generatedTxnId: transfers.generatedTxnId }).from(transfers)
      .where(and(eq(transfers.userId, user.id), or(inArray(transfers.outTxnId, txnIds), inArray(transfers.inTxnId, txnIds))))
    // Ids collected first: deleting a counterpart sets `generated_txn_id` null (and cascades its transfer).
    const generated = touching.map(t => t.generatedTxnId).filter(g => g !== null)
    if (generated.length) await tx.delete(transactions).where(and(eq(transactions.userId, user.id), inArray(transactions.id, generated)))
    if (touching.length) await tx.delete(transfers).where(and(eq(transfers.userId, user.id), inArray(transfers.id, touching.map(t => t.id))))
    await tx.delete(transactions).where(and(eq(transactions.userId, user.id), eq(transactions.importId, id)))
    await tx.delete(imports).where(own)
  })
  setResponseStatus(event, 204)
  return null
})
