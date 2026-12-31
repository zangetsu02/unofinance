import { and, eq } from 'drizzle-orm'
import { categories, transactions } from '../../database/schema'

// Its transactions become uncategorized (FK set null) and its rules go (FK cascade).
export default defineEventHandler(async (event) => {
  const category = await getOwnedCategory(event, getRouterParam(event, 'id') ?? '')
  const user = await requireUser(event)
  const db = useDB()
  if (await db.query.categories.findFirst({ where: and(eq(categories.userId, user.id), eq(categories.parentId, category.id)) })) {
    throw createError({ statusCode: 409, statusMessage: 'Category has subcategories' })
  }
  await db.transaction(async (tx) => {
    await tx.update(transactions).set({ categorySource: null }).where(and(eq(transactions.userId, user.id), eq(transactions.categoryId, category.id)))
    await tx.delete(categories).where(and(eq(categories.id, category.id), eq(categories.userId, user.id)))
  })
  setResponseStatus(event, 204)
  return null
})
