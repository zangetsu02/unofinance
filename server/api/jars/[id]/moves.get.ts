import { and, desc, eq } from 'drizzle-orm'
import { jarMoves } from '../../../database/schema'

/** The jar's moves, newest first. */
export default defineEventHandler(async (event) => {
  const jar = await getOwnedJar(event, getRouterParam(event, 'id') ?? '')
  const user = await requireUser(event)
  const rows = await useDB().select().from(jarMoves).where(and(eq(jarMoves.userId, user.id), eq(jarMoves.jarId, jar.id)))
    .orderBy(desc(jarMoves.movedOn), desc(jarMoves.createdAt), desc(jarMoves.id))
  return rows.map(r => ({ id: r.id, amountCents: r.amountCents, movedOn: r.movedOn, note: r.note }))
})
