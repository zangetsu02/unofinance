import { asc, eq } from 'drizzle-orm'
import { importTemplates } from '../../database/schema'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  return useDB().select({ id: importTemplates.id, name: importTemplates.name, options: importTemplates.options })
    .from(importTemplates).where(eq(importTemplates.userId, user.id)).orderBy(asc(importTemplates.name), asc(importTemplates.id))
})
