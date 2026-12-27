import { and, eq } from 'drizzle-orm'
import { accounts } from '../../database/schema'

// Transactions, imports, jars and bills of the account go with it (FK cascade).
export default defineEventHandler(async (event) => {
  const account = await getOwnedAccount(event, getRouterParam(event, 'id') ?? '')
  const user = await requireUser(event)
  await useDB().delete(accounts).where(and(eq(accounts.id, account.id), eq(accounts.userId, user.id)))
  setResponseStatus(event, 204)
  return null
})
