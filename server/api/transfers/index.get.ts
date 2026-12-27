import { eq, inArray } from 'drizzle-orm'
import { transfers } from '../../database/schema'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const parsed = transferQuery.safeParse(getQuery(event))
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: 'Invalid query' })
  const { status } = parsed.data
  // Rejected rows only exist to block re-proposals; they are never listed.
  return loadTransfers(user.id, status ? eq(transfers.status, status) : inArray(transfers.status, ['pending', 'confirmed']))
})
