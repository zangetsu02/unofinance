import { v7 as uuidv7 } from 'uuid'
import { z } from 'zod'
import { projects } from '../../database/schema'

const body = z.object({ name: z.string().trim().min(1).max(60) })

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const parsed = body.safeParse(await readBody(event))
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: 'Invalid project name' })
  const [row] = await useDB().insert(projects).values({ id: uuidv7(), userId: user.id, name: parsed.data.name }).returning()
  return toProject(row!)
})
