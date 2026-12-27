import { and, eq, inArray } from 'drizzle-orm'
import { v7 as uuidv7 } from 'uuid'
import { transactions, transfers } from '../../database/schema'
import { fingerprint } from '../../../shared/ledger'
import type { TransferKind, Txn } from '../../../shared/personal-types'

const bad = (statusMessage: string) => createError({ statusCode: 400, statusMessage })
const MAX_DAYS = 30

// Body: { outId, inId, kind? } pairs two existing rows; { txnId, accountId } creates the counterpart on a cash or card account.
// Either way the transfer is confirmed at once and both rows lose their category.
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const input = await readInput(event, transferInput, 'Invalid transfer')
  const kinds = new Map((await loadAccounts(user.id)).map(a => [a.id, a.kind]))
  const kindOf = (a: string, b: string) => kinds.get(a) === 'card' || kinds.get(b) === 'card' ? 'card_payment' as const : 'transfer' as const
  const free = (...txns: Txn[]) => {
    if (txns.some(t => t.transfer)) throw createError({ statusCode: 409, statusMessage: 'Transaction is in a transfer' })
  }

  let pair: { outId: string, inId: string, kind: TransferKind }
  let generated: typeof transactions.$inferInsert | null = null
  if ('outId' in input) {
    const out = await getOwnedTxn(event, input.outId)
    const inn = await getOwnedTxn(event, input.inId)
    if (out.amountCents >= 0 || inn.amountCents !== -out.amountCents || out.accountId === inn.accountId) throw bad('Amounts must be opposite, on two accounts')
    if (Math.abs(Date.parse(out.bookedOn) - Date.parse(inn.bookedOn)) > MAX_DAYS * 86_400_000) throw bad(`Dates are more than ${MAX_DAYS} days apart`)
    free(out, inn)
    pair = { outId: out.id, inId: inn.id, kind: input.kind ?? kindOf(out.accountId, inn.accountId) }
  }
  else {
    const txn = await getOwnedTxn(event, input.txnId)
    const account = await getOwnedAccount(event, input.accountId)
    if (account.kind !== 'cash' && account.kind !== 'card') throw bad('Counterpart account must be cash or card')
    if (account.id === txn.accountId) throw bad('Counterpart account must differ')
    free(txn)
    const amountCents = -txn.amountCents
    generated = {
      id: uuidv7(), userId: user.id, accountId: account.id, bookedOn: txn.bookedOn, amountCents, description: txn.description,
      origin: 'manual', fingerprint: fingerprint(txn.bookedOn, amountCents, txn.description)
    }
    pair = { ...(txn.amountCents < 0 ? { outId: txn.id, inId: generated.id! } : { outId: generated.id!, inId: txn.id }), kind: kindOf(txn.accountId, account.id) }
  }

  const id = await useDB().transaction(async (tx) => {
    if (generated) await tx.insert(transactions).values(generated)
    // A pair rejected earlier becomes this confirmed transfer: the explicit choice wins.
    const [row] = await tx.insert(transfers)
      .values({ id: uuidv7(), userId: user.id, status: 'confirmed', outTxnId: pair.outId, inTxnId: pair.inId, kind: pair.kind, generatedTxnId: generated?.id ?? null })
      .onConflictDoUpdate({ target: [transfers.outTxnId, transfers.inTxnId], set: { kind: pair.kind, status: 'confirmed' } })
      .returning({ id: transfers.id })
    await tx.update(transactions).set({ categoryId: null, categorySource: null })
      .where(and(eq(transactions.userId, user.id), inArray(transactions.id, [pair.outId, pair.inId])))
    return row!.id
  })
  setResponseStatus(event, 201)
  return (await loadTransfers(user.id, eq(transfers.id, id)))[0]!
})
