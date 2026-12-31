import { and, eq } from 'drizzle-orm'
import { jarMoves } from '../../../../database/schema'

// Undoing a move is checked like the opposite move: no negative jar, no allocation over the balance.
export default defineEventHandler(async (event) => {
  const jar = await getOwnedJar(event, getRouterParam(event, 'id') ?? '')
  const user = await requireUser(event)
  const moveId = uuidParam(event, 'moveId')
  await useDB().transaction(async (tx) => {
    const where = and(eq(jarMoves.id, moveId), eq(jarMoves.jarId, jar.id), eq(jarMoves.userId, user.id))
    const [move] = await tx.select().from(jarMoves).where(where)
    if (!move) throw createError({ statusCode: 404, statusMessage: 'Not Found' })
    await checkJarMove(user.id, jar, -move.amountCents, tx)
    await tx.delete(jarMoves).where(where)
  })
  setResponseStatus(event, 204)
  return null
})
