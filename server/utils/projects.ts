import type { H3Event } from 'h3'
import { and, eq } from 'drizzle-orm'
import { validate as isUuid } from 'uuid'
import { projects } from '../database/schema'
import type { Project } from '../../shared/types'
import { requireUser } from './auth'
import { useDB } from './db'

export const toProject = (r: typeof projects.$inferSelect): Project => ({ id: r.id, name: r.name, createdAt: r.createdAt.toISOString() })

/** 404 when missing, owned by someone else, or id is not a uuid. */
export async function getOwnedProject(event: H3Event, id: string): Promise<Project> {
  const user = await requireUser(event)
  const row = isUuid(id)
    ? await useDB().query.projects.findFirst({ where: and(eq(projects.id, id), eq(projects.userId, user.id)) })
    : undefined
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  return toProject(row)
}
