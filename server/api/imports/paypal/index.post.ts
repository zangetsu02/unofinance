import { and, eq } from 'drizzle-orm'
import { transactions } from '../../../database/schema'
import { mapRows } from '../../../../shared/csv'
import { matchPaypal } from '../../../../shared/ledger'

/**
 * Renames the chosen PayPal movements after their merchant, keeping the bank's text in the note, then applies rules.
 * The fingerprint stays the bank's, so importing the bank file again still finds these rows as duplicates.
 */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const input = await readCsvInput(event, paypalInput, 'Invalid import')
  await getOwnedAccount(event, input.accountId)
  const wanted = new Set(input.lines)
  const picked = matchPaypal(mapRows(input.text, input.options).rows, await loadPaypalTxns(user.id, input.accountId)).matched.filter(m => wanted.has(m.row.line))
  if (picked.length !== wanted.size) throw createError({ statusCode: 400, statusMessage: 'Unknown lines' })
  await useDB().transaction(async (tx) => {
    for (const { row, txn } of picked) {
      const note = [txn.description, txn.note].filter(Boolean).join(' · ').slice(0, 500)
      await tx.update(transactions).set({ description: row.description.slice(0, 500), note })
        .where(and(eq(transactions.id, txn.id), eq(transactions.userId, user.id)))
    }
    await applyRules(user.id, picked.map(m => m.txn.id), tx)
  })
  return { updated: picked.length }
})
