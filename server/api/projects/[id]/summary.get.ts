import { z } from 'zod'
import { projectSummary } from '../../../../shared/project-math'

const year = z.coerce.number().int().min(2000).max(2100)

export default defineEventHandler(async (event) => {
  const project = await getOwnedProject(event, getRouterParam(event, 'id') ?? '')
  const user = await requireUser(event)
  const now = today()
  const raw = getQuery(event).year
  const parsed = raw === undefined ? year.safeParse(now.slice(0, 4)) : year.safeParse(raw)
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: 'Invalid year' })
  const { clients, resources } = await loadProjectData(user.id, project.id)
  return projectSummary(clients, resources, now, parsed.data)
})
