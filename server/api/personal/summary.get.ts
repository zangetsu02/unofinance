import { monthReport, trend } from '../../../shared/ledger'

/** Everything the personal dashboard widgets read, in one request. */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const now = today()
  const month = now.slice(0, 7)
  const [{ accounts, txns, categories }, jars, bills] = await Promise.all([loadLedger(user.id), loadJars(user.id), loadBillsView(user.id, now)])
  const { proposed: _, ...billsDue } = bills
  return { today: now, accounts, jars, month: monthReport(txns, categories, month), trend: trend(txns, categories, month), bills: billsDue }
})
