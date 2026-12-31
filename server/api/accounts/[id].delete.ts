import { and, eq, inArray } from 'drizzle-orm'
import { accounts, transactions } from '../../database/schema'

// Transactions, imports, jars and bills of the account go with it (FK cascade); counterparts generated on other accounts too.
export default defineEventHandler(async (event) => {
  const account = await getOwnedAccount(event, getRouterParam(event, 'id') ?? '')
  const user = await requireUser(event)
  await useDB().transaction(async (tx) => {
    const own = tx.select({ id: transactions.id }).from(transactions).where(and(eq(transactions.userId, user.id), eq(transactions.accountId, account.id)))
    const generated = await generatedCounterparts(user.id, own, tx)
    if (generated.length) await tx.delete(transactions).where(and(eq(transactions.userId, user.id), inArray(transactions.id, generated)))
    await tx.delete(accounts).where(and(eq(accounts.id, account.id), eq(accounts.userId, user.id)))
  })
  setResponseStatus(event, 204)
  return null
})
