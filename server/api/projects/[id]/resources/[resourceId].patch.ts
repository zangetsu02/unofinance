import { and, eq } from 'drizzle-orm'
import { resources } from '../../../../database/schema'

export default defineEventHandler(async (event) => {
  const project = await getOwnedProject(event, getRouterParam(event, 'id') ?? '')
  const user = await requireUser(event)
  const input = await readInput(event, resourceInput, 'Invalid resource')
  const [row] = await useDB().update(resources).set(input)
    .where(and(eq(resources.id, uuidParam(event, 'resourceId')), eq(resources.projectId, project.id), eq(resources.userId, user.id))).returning()
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  const found = (await loadProjectData(user.id, project.id)).resources.find(r => r.id === row.id)
  return found!
})
