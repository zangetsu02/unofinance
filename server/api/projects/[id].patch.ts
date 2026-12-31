import { and, eq } from 'drizzle-orm'
import { projects } from '../../database/schema'

export default defineEventHandler(async (event) => {
  const project = await getOwnedProject(event, getRouterParam(event, 'id') ?? '')
  const user = await requireUser(event)
  const { name } = await readInput(event, projectNameInput, 'Invalid project name')
  const [row] = await useDB().update(projects).set({ name }).where(and(eq(projects.id, project.id), eq(projects.userId, user.id))).returning()
  return toProject(row!)
})
