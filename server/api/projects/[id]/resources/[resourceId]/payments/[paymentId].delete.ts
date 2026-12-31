import { and, eq } from 'drizzle-orm'
import { resourcePayments, resources } from '../../../../../../database/schema'

export default defineEventHandler(async (event) => {
  const project = await getOwnedProject(event, getRouterParam(event, 'id') ?? '')
  const user = await requireUser(event)
  const resource = await useDB().query.resources.findFirst({
    where: and(eq(resources.id, uuidParam(event, 'resourceId')), eq(resources.projectId, project.id), eq(resources.userId, user.id))
  })
  const rows = resource
    ? await useDB().delete(resourcePayments)
      .where(and(eq(resourcePayments.id, uuidParam(event, 'paymentId')), eq(resourcePayments.resourceId, resource.id), eq(resourcePayments.userId, user.id)))
      .returning({ id: resourcePayments.id })
    : []
  if (!rows.length) throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  setResponseStatus(event, 204)
  return null
})
