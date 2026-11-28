import type { H3Event } from 'h3'
import { getOwnedProject } from './projects'
import { requireUser, type User } from './auth'
import type { WidgetKind } from '../../shared/widgets'

/** Authenticates, validates `:context` ('personal' | 'project:<uuid>': 400 otherwise) and checks project ownership (404). */
export async function resolveDashboardContext(event: H3Event): Promise<{ user: User, context: string, kind: WidgetKind }> {
  const user = await requireUser(event)
  const context = getRouterParam(event, 'context') ?? '' // already decoded by the router
  if (context === 'personal') return { user, context, kind: 'personal' }
  if (!context.startsWith('project:')) throw createError({ statusCode: 400, statusMessage: 'Invalid context' })
  await getOwnedProject(event, context.slice('project:'.length))
  return { user, context, kind: 'project' }
}
