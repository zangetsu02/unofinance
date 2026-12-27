import { and, eq } from 'drizzle-orm'
import { transactions } from '../../database/schema'
import { fingerprint } from '../../../shared/ledger'

export default defineEventHandler(async (event) => {
  const txn = await getOwnedTxn(event, getRouterParam(event, 'id') ?? '')
  const user = await requireUser(event)
  const { categoryId, ...input } = await readInput(event, txnPatchInput, 'Invalid transaction')
  if (categoryId) {
    await getOwnedCategory(event, categoryId)
    if (txn.transfer?.status === 'confirmed') throw createError({ statusCode: 400, statusMessage: 'Transaction is in a confirmed transfer' })
  }
  const next = { ...txn, ...input }
  const set = {
    ...input,
    ...((input.bookedOn ?? input.amountCents ?? input.description) !== undefined && { fingerprint: fingerprint(next.bookedOn, next.amountCents, next.description) }),
    ...(categoryId !== undefined && { categoryId, categorySource: categoryId ? 'manual' : null })
  }
  if (Object.keys(set).length) await useDB().update(transactions).set(set).where(and(eq(transactions.id, txn.id), eq(transactions.userId, user.id)))
  return (await loadTxns(user.id, eq(transactions.id, txn.id)))[0]!
})
