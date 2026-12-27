import { and, eq } from 'drizzle-orm'
import { jars } from '../../database/schema'

export default defineEventHandler(async (event) => {
  const jar = await getOwnedJar(event, getRouterParam(event, 'id') ?? '')
  const user = await requireUser(event)
  const input = await readInput(event, jarPatchInput, 'Invalid jar')
  if (Object.keys(input).length) await useDB().update(jars).set(input).where(and(eq(jars.id, jar.id), eq(jars.userId, user.id)))
  return (await loadJars(user.id, eq(jars.id, jar.id)))[0]
})
