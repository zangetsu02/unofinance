import { and, eq } from 'drizzle-orm'
import { importTemplates } from '../../database/schema'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const rows = await useDB().delete(importTemplates).where(and(eq(importTemplates.id, uuidParam(event, 'id')), eq(importTemplates.userId, user.id)))
    .returning({ id: importTemplates.id })
  if (!rows.length) throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  setResponseStatus(event, 204)
  return null
})
