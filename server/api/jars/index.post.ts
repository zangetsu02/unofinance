import { v7 as uuidv7 } from 'uuid'
import { jars } from '../../database/schema'
import type { Jar } from '../../../shared/personal-types'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const input = await readInput(event, jarInput, 'Invalid jar')
  await getOwnedAccount(event, input.accountId)
  const [row] = await useDB().insert(jars).values({ ...input, id: uuidv7(), userId: user.id }).returning()
  setResponseStatus(event, 201)
  return { id: row!.id, accountId: row!.accountId, name: row!.name, targetCents: row!.targetCents, targetOn: row!.targetOn, balanceCents: 0 } satisfies Jar
})
