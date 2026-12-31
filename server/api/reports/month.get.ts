import { monthReport } from '../../../shared/ledger'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const parsed = monthQuery.safeParse(getQuery(event))
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: 'Invalid query' })
  const { txns, categories } = await loadLedger(user.id)
  return monthReport(txns, categories, parsed.data.month ?? today().slice(0, 7))
})
