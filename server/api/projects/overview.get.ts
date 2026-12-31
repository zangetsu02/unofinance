import { asc, eq } from 'drizzle-orm'
import { projects } from '../../database/schema'
import { monthFigures, monthOf, renewals } from '../../../shared/project-math'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const now = today()
  const rows = await useDB().select().from(projects).where(eq(projects.userId, user.id)).orderBy(asc(projects.name), asc(projects.id))
  return Promise.all(rows.map(async (row) => {
    const { clients, resources } = await loadProjectData(user.id, row.id)
    return { project: toProject(row), month: monthFigures(clients, resources, monthOf(now)), nextRenewal: renewals(resources, now)[0] ?? null }
  }))
})
