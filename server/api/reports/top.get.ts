import { topExpenses } from '../../../shared/ledger'

/** The 10 largest reported outflows between `from` and `to` (inclusive, default: this month). */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const parsed = rangeQuery.safeParse(getQuery(event))
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: 'Invalid query' })
  const month = today().slice(0, 7)
  const { from = `${month}-01`, to = `${month}-31` } = parsed.data // string bounds: -31 covers every month end
  return topExpenses(await loadTxns(user.id), from, to)
})
