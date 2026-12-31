import { eq } from 'drizzle-orm'
import { v7 as uuidv7 } from 'uuid'
import { jarMoves, jars } from '../../../database/schema'

/** Deposit (positive) or withdrawal (negative); returns the jar with its new balance. */
export default defineEventHandler(async (event) => {
  const jar = await getOwnedJar(event, getRouterParam(event, 'id') ?? '')
  const user = await requireUser(event)
  const input = await readInput(event, jarMoveInput, 'Invalid jar move')
  const updated = await useDB().transaction(async (tx) => {
    await checkJarMove(user.id, jar, input.amountCents, tx)
    await tx.insert(jarMoves).values({ ...input, id: uuidv7(), userId: user.id, jarId: jar.id })
    return (await loadJars(user.id, eq(jars.id, jar.id), tx))[0]
  })
  setResponseStatus(event, 201)
  return updated
})
