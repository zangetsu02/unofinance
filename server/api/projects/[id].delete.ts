import { and, eq } from 'drizzle-orm'
import { dashboards, projects } from '../../database/schema'

export default defineEventHandler(async (event) => {
  const project = await getOwnedProject(event, getRouterParam(event, 'id') ?? '')
  const user = await requireUser(event)
  await useDB().transaction(async (tx) => {
    await tx.delete(dashboards).where(and(eq(dashboards.userId, user.id), eq(dashboards.context, `project:${project.id}`)))
    await tx.delete(projects).where(and(eq(projects.id, project.id), eq(projects.userId, user.id)))
  })
  setResponseStatus(event, 204)
  return null
})
