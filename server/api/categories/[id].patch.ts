import { and, eq } from 'drizzle-orm'
import { categories } from '../../database/schema'

export default defineEventHandler(async (event) => {
  const category = await getOwnedCategory(event, getRouterParam(event, 'id') ?? '')
  const user = await requireUser(event)
  const input = await readInput(event, categoryPatchInput, 'Invalid category')
  const db = useDB()
  const parent = input.parentId ? await getOwnedCategory(event, input.parentId) : null
  if (parent) {
    const hasChildren = await db.query.categories.findFirst({ where: and(eq(categories.userId, user.id), eq(categories.parentId, category.id)) })
    if (parent.id === category.id || parent.parentId || hasChildren) throw createError({ statusCode: 400, statusMessage: 'Categories have two levels at most' })
  }
  const kind = parent?.kind ?? input.kind // a child inherits its parent's kind
  const row = await db.transaction(async (tx) => {
    const [r] = await tx.update(categories).set({ ...input, kind }).where(and(eq(categories.id, category.id), eq(categories.userId, user.id))).returning()
    if (!parent) await tx.update(categories).set({ kind }).where(and(eq(categories.userId, user.id), eq(categories.parentId, category.id)))
    return r!
  })
  return toCategory(row)
})
