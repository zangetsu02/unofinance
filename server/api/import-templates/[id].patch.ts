import { and, eq } from 'drizzle-orm'
import { importTemplates } from '../../database/schema'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const id = uuidParam(event, 'id')
  const input = await readInput(event, importTemplateInput, 'Invalid import template')
  const [row] = await useDB().update(importTemplates).set(input).where(and(eq(importTemplates.id, id), eq(importTemplates.userId, user.id)))
    .returning({ id: importTemplates.id, name: importTemplates.name, options: importTemplates.options })
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  return row
})
