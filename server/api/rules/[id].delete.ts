import { and, eq } from 'drizzle-orm'
import { rules } from '../../database/schema'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const rows = await useDB().delete(rules).where(and(eq(rules.id, uuidParam(event, 'id')), eq(rules.userId, user.id))).returning({ id: rules.id })
  if (!rows.length) throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  setResponseStatus(event, 204)
  return null
})
