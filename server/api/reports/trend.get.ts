import { trend } from '../../../shared/ledger'

/** 6 months ending with `month` (default: this month), optionally one category and its children. */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const parsed = monthQuery.safeParse(getQuery(event))
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: 'Invalid query' })
  const { txns, categories } = await loadLedger(user.id)
  return trend(txns, categories, parsed.data.month ?? today().slice(0, 7), parsed.data.categoryId)
})
