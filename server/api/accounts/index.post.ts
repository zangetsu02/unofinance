import { v7 as uuidv7 } from 'uuid'
import { accounts } from '../../database/schema'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const input = await readInput(event, accountInput, 'Invalid account')
  const [row] = await useDB().insert(accounts).values({ ...input, id: uuidv7(), userId: user.id }).returning()
  setResponseStatus(event, 201)
  return toAccount(row!, 0, 0)
})
