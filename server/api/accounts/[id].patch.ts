import { and, eq } from 'drizzle-orm'
import { accounts } from '../../database/schema'

export default defineEventHandler(async (event) => {
  const account = await getOwnedAccount(event, getRouterParam(event, 'id') ?? '')
  const user = await requireUser(event)
  const input = await readInput(event, accountInput, 'Invalid account')
  const [row] = await useDB().update(accounts).set(input).where(and(eq(accounts.id, account.id), eq(accounts.userId, user.id))).returning()
  return toAccount(row!, account.balanceCents - account.openingCents, account.allocatedCents)
})
