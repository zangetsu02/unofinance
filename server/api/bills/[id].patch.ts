import { and, eq, gte } from 'drizzle-orm'
import { bills, transactions } from '../../database/schema'
import { addMonths } from '../../../shared/project-math'

/** Full object or any part of it, `{ status }` included; becoming active links the last 3 months' movements. */
export default defineEventHandler(async (event) => {
  const bill = await getOwnedBill(event, getRouterParam(event, 'id') ?? '')
  const user = await requireUser(event)
  const raw = await readBody(event)
  const parsed = billInput.safeParse({ ...bill, ...(raw && typeof raw === 'object' ? raw : {}) })
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: 'Invalid bill' })
  const input = parsed.data
  if (input.accountId !== bill.accountId) await getOwnedAccount(event, input.accountId)
  if (input.categoryId && input.categoryId !== bill.categoryId) await getOwnedCategory(event, input.categoryId)
  const row = await useDB().transaction(async (tx) => {
    const [r] = await tx.update(bills).set(input).where(and(eq(bills.id, bill.id), eq(bills.userId, user.id))).returning()
    if (input.status === 'active' && bill.status !== 'active') {
      const recent = await tx.select({ id: transactions.id }).from(transactions)
        .where(and(eq(transactions.userId, user.id), gte(transactions.bookedOn, addMonths(today(), -3))))
      await linkBills(user.id, recent.map(t => t.id), tx)
    }
    return r!
  })
  return toBill(row)
})
