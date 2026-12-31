import { eq, sql } from 'drizzle-orm'
import { v7 as uuidv7 } from 'uuid'
import { accounts, jarMoves, jars } from '../../database/schema'
import type { Jar } from '../../../shared/personal-types'

/**
 * Creates a jar. `inBoxCents` is money already sitting in a bank box: the bank's statement never showed it leaving,
 * so it raises the account's opening balance and fills the jar by the same amount, leaving "available" unchanged.
 */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const { inBoxCents, movedOn, ...input } = await readInput(event, jarCreateInput, 'Invalid jar')
  await getOwnedAccount(event, input.accountId)
  const row = await useDB().transaction(async (tx) => {
    const [jar] = await tx.insert(jars).values({ ...input, id: uuidv7(), userId: user.id }).returning()
    if (inBoxCents) {
      await tx.update(accounts).set({ openingCents: sql`${accounts.openingCents} + ${inBoxCents}` }).where(eq(accounts.id, input.accountId))
      await tx.insert(jarMoves).values({ id: uuidv7(), userId: user.id, jarId: jar!.id, amountCents: inBoxCents, movedOn: movedOn ?? today(), note: '' })
    }
    return jar!
  })
  setResponseStatus(event, 201)
  return { id: row.id, accountId: row.accountId, name: row.name, targetCents: row.targetCents, targetOn: row.targetOn, balanceCents: inBoxCents } satisfies Jar
})
