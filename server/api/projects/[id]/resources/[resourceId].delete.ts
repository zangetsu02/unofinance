import { and, eq } from 'drizzle-orm'
import { resources } from '../../../../database/schema'

export default defineEventHandler(async (event) => {
  const project = await getOwnedProject(event, getRouterParam(event, 'id') ?? '')
  const user = await requireUser(event)
  const rows = await useDB().delete(resources)
    .where(and(eq(resources.id, uuidParam(event, 'resourceId')), eq(resources.projectId, project.id), eq(resources.userId, user.id))).returning({ id: resources.id })
  if (!rows.length) throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  setResponseStatus(event, 204)
  return null
})
