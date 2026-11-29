import { and, eq } from 'drizzle-orm'
import { clients } from '../../../../database/schema'

export default defineEventHandler(async (event) => {
  const project = await getOwnedProject(event, getRouterParam(event, 'id') ?? '')
  const user = await requireUser(event)
  const input = await readInput(event, clientInput, 'Invalid client')
  const [row] = await useDB().update(clients).set(input)
    .where(and(eq(clients.id, uuidParam(event, 'clientId')), eq(clients.projectId, project.id), eq(clients.userId, user.id))).returning()
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  return toClient(row)
})
