import { and, eq } from 'drizzle-orm'
import { transactions } from '../../database/schema'
import { mapRows } from '../../../shared/csv'
import { markDuplicates, matchRule } from '../../../shared/ledger'

/** Parses the text with the given options and flags duplicates and rule suggestions; writes nothing. */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const input = await readCsvInput(event, importPreviewInput, 'Invalid import')
  await getOwnedAccount(event, input.accountId)
  const { rows, errors } = mapRows(input.text, input.options)
  const [existing, ruleList] = await Promise.all([
    useDB().select({ fingerprint: transactions.fingerprint }).from(transactions)
      .where(and(eq(transactions.userId, user.id), eq(transactions.accountId, input.accountId))),
    loadRules(user.id)
  ])
  const duplicate = markDuplicates(rows, existing.map(e => e.fingerprint))
  return { rows: rows.map((r, i) => ({ ...r, duplicate: duplicate[i]!, categoryId: matchRule(r, ruleList)?.categoryId ?? null })), errors }
})
