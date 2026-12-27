import { and, eq } from 'drizzle-orm'
import { bills } from '../../database/schema'

// Linked movements stay, unlinked (bill_id set null).
export default defineEventHandler(async (event) => {
  const bill = await getOwnedBill(event, getRouterParam(event, 'id') ?? '')
  const user = await requireUser(event)
  await useDB().delete(bills).where(and(eq(bills.id, bill.id), eq(bills.userId, user.id)))
  setResponseStatus(event, 204)
  return null
})
