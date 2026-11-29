import { asc, eq } from 'drizzle-orm'
import { projects } from '../../database/schema'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const rows = await useDB().select().from(projects).where(eq(projects.userId, user.id)).orderBy(asc(projects.createdAt), asc(projects.id))
  return rows.map(toProject)
})
