import { and, eq } from 'drizzle-orm'
import { jars } from '../../database/schema'

// Its moves go with it (cascade): the money is simply no longer earmarked.
export default defineEventHandler(async (event) => {
  const jar = await getOwnedJar(event, getRouterParam(event, 'id') ?? '')
  const user = await requireUser(event)
  await useDB().delete(jars).where(and(eq(jars.id, jar.id), eq(jars.userId, user.id)))
  setResponseStatus(event, 204)
  return null
})
