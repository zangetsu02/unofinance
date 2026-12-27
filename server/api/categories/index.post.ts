import { v7 as uuidv7 } from 'uuid'
import { categories } from '../../database/schema'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const input = await readInput(event, categoryInput, 'Invalid category')
  const parent = input.parentId ? await getOwnedCategory(event, input.parentId) : null
  if (parent?.parentId) throw createError({ statusCode: 400, statusMessage: 'Categories have two levels at most' })
  const [row] = await useDB().insert(categories)
    .values({ ...input, kind: parent?.kind ?? input.kind, id: uuidv7(), userId: user.id }).returning()
  setResponseStatus(event, 201)
  return toCategory(row!)
})
