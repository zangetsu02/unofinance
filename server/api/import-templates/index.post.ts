import { v7 as uuidv7 } from 'uuid'
import { importTemplates } from '../../database/schema'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const input = await readInput(event, importTemplateInput, 'Invalid import template')
  const [row] = await useDB().insert(importTemplates).values({ ...input, id: uuidv7(), userId: user.id })
    .returning({ id: importTemplates.id, name: importTemplates.name, options: importTemplates.options })
  setResponseStatus(event, 201)
  return row!
})
