import { v7 as uuidv7 } from 'uuid'
import { rules } from '../../database/schema'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const input = await readInput(event, ruleInput, 'Invalid rule')
  await getOwnedCategory(event, input.categoryId)
  const [row] = await useDB().insert(rules).values({ ...input, id: uuidv7(), userId: user.id }).returning()
  setResponseStatus(event, 201)
  return toRule(row!)
})
