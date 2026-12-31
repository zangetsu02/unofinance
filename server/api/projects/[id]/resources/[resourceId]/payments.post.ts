import { and, eq } from 'drizzle-orm'
import { v7 as uuidv7 } from 'uuid'
import { resourcePayments, resources } from '../../../../../database/schema'

export default defineEventHandler(async (event) => {
  const project = await getOwnedProject(event, getRouterParam(event, 'id') ?? '')
  const user = await requireUser(event)
  const input = await readInput(event, paymentInput, 'Invalid payment')
  const resource = await useDB().query.resources.findFirst({
    where: and(eq(resources.id, uuidParam(event, 'resourceId')), eq(resources.projectId, project.id), eq(resources.userId, user.id))
  })
  if (!resource) throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  const [row] = await useDB().insert(resourcePayments).values({ ...input, id: uuidv7(), userId: user.id, resourceId: resource.id }).returning()
  setResponseStatus(event, 201)
  return toPayment(row!)
})
