import { and, asc, eq } from 'drizzle-orm'
import { clients } from '../../../../database/schema'

export default defineEventHandler(async (event) => {
  const project = await getOwnedProject(event, getRouterParam(event, 'id') ?? '')
  const user = await requireUser(event)
  const rows = await useDB().select().from(clients).where(and(eq(clients.userId, user.id), eq(clients.projectId, project.id))).orderBy(asc(clients.name))
  return rows.map(toClient)
})
