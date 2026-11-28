import { and, eq } from 'drizzle-orm'
import { dashboards } from '../../database/schema'
import { normalizeLayout } from '../../../shared/widgets'

export default defineEventHandler(async (event) => {
  const { user, context, kind } = await resolveDashboardContext(event)
  const row = await useDB().query.dashboards.findFirst({ where: and(eq(dashboards.userId, user.id), eq(dashboards.context, context)) })
  return normalizeLayout(kind, row?.layout ?? null)
})
