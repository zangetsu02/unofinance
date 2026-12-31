import type { H3Event } from 'h3'
import { and, asc, desc, eq } from 'drizzle-orm'
import { validate as isUuid } from 'uuid'
import { clients, projects, resourcePayments, resources } from '../database/schema'
import type { Client, Project, Resource, ResourceKind, ResourcePayment } from '../../shared/types'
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

export const toClient = (r: typeof clients.$inferSelect): Client => ({
  id: r.id, projectId: r.projectId, name: r.name, offer: r.offer,
  oneOffCents: r.oneOffCents, oneOffOn: r.oneOffOn,
  feeCents: r.feeCents, feeStartOn: r.feeStartOn, feeEndOn: r.feeEndOn
})

export const toPayment = (r: typeof resourcePayments.$inferSelect): ResourcePayment => ({
  id: r.id, resourceId: r.resourceId, amountCents: r.amountCents, paidOn: r.paidOn, months: r.months
})

export const toResource = (r: typeof resources.$inferSelect, payments: (typeof resourcePayments.$inferSelect)[]): Resource => ({
  id: r.id, projectId: r.projectId, kind: r.kind as ResourceKind, name: r.name, provider: r.provider,
  deactivatedOn: r.deactivatedOn, payments: payments.map(toPayment)
})

/** Callers must already have checked ownership of the project. */
export async function loadProjectData(userId: string, projectId: string): Promise<{ clients: Client[], resources: Resource[] }> {
  const db = useDB()
  const [cs, rs] = await Promise.all([
    db.select().from(clients).where(and(eq(clients.userId, userId), eq(clients.projectId, projectId))).orderBy(asc(clients.name)),
    db.select().from(resources).where(and(eq(resources.userId, userId), eq(resources.projectId, projectId))).orderBy(asc(resources.name))
  ])
  const ps = rs.length
    ? await db.select({ p: resourcePayments }).from(resourcePayments).innerJoin(resources, eq(resourcePayments.resourceId, resources.id))
      .where(and(eq(resourcePayments.userId, userId), eq(resources.projectId, projectId))).orderBy(desc(resourcePayments.paidOn))
    : []
  return {
    clients: cs.map(toClient),
    resources: rs.map(r => toResource(r, ps.map(x => x.p).filter(p => p.resourceId === r.id)))
  }
}
