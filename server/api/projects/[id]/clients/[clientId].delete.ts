import { and, eq } from 'drizzle-orm'
import { clients } from '../../../../database/schema'

export default defineEventHandler(async (event) => {
  const project = await getOwnedProject(event, getRouterParam(event, 'id') ?? '')
  const user = await requireUser(event)
  const rows = await useDB().delete(clients)
    .where(and(eq(clients.id, uuidParam(event, 'clientId')), eq(clients.projectId, project.id), eq(clients.userId, user.id))).returning({ id: clients.id })
  if (!rows.length) throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  setResponseStatus(event, 204)
  return null
})
