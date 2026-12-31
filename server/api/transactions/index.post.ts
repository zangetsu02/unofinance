import { eq } from 'drizzle-orm'
import { v7 as uuidv7 } from 'uuid'
import { transactions } from '../../database/schema'
import { fingerprint } from '../../../shared/ledger'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const input = await readInput(event, txnInput, 'Invalid transaction')
  await getOwnedAccount(event, input.accountId)
  const id = uuidv7()
  const txn = await useDB().transaction(async (tx) => {
    await tx.insert(transactions).values({
      ...input, id, userId: user.id, origin: 'manual', fingerprint: fingerprint(input.bookedOn, input.amountCents, input.description)
    })
    await applyRules(user.id, [id], tx)
    await storeTransferProposals(user.id, tx)
    await linkBills(user.id, [id], tx)
    return (await loadTxns(user.id, eq(transactions.id, id), tx))[0]!
  })
  setResponseStatus(event, 201)
  return txn
})
