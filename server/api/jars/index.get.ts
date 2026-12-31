import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { jars } from '../../database/schema'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const parsed = z.object({ accountId: z.uuid().optional() }).safeParse(getQuery(event))
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: 'Invalid query' })
  return loadJars(user.id, parsed.data.accountId ? eq(jars.accountId, parsed.data.accountId) : undefined)
})
