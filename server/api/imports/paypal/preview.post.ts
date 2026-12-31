import { mapRows } from '../../../../shared/csv'
import { matchPaypal, matchRule } from '../../../../shared/ledger'

/** Pairs a PayPal export with the account's PayPal movements and suggests a category per merchant; writes nothing. */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const input = await readCsvInput(event, importPreviewInput, 'Invalid import')
  await getOwnedAccount(event, input.accountId)
  const { rows, errors } = mapRows(input.text, input.options)
  const [txns, ruleList] = await Promise.all([loadPaypalTxns(user.id, input.accountId), loadRules(user.id)])
  const { matched, unmatched } = matchPaypal(rows, txns)
  return {
    matched: matched.map(({ row, txn }) => ({
      ...row,
      txn: { id: txn.id, bookedOn: txn.bookedOn, description: txn.description, categoryId: txn.categoryId },
      categoryId: txn.categoryId ?? matchRule(row, ruleList)?.categoryId ?? null
    })),
    unmatched,
    errors
  }
})
