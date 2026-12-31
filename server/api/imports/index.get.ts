import { and, desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { imports } from '../../database/schema'

const query = z.object({ accountId: z.uuid().optional() })

/** Imports newest first, optionally for one account. */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const parsed = query.safeParse(getQuery(event))
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: 'Invalid query' })
  const { accountId } = parsed.data
  return useDB().select({ id: imports.id, accountId: imports.accountId, fileName: imports.fileName, rowCount: imports.rowCount, createdAt: imports.createdAt })
    .from(imports).where(and(eq(imports.userId, user.id), accountId ? eq(imports.accountId, accountId) : undefined))
    .orderBy(desc(imports.createdAt), desc(imports.id))
})
