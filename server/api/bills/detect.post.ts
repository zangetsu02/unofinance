import { v7 as uuidv7 } from 'uuid'
import { bills } from '../../database/schema'
import { detectBills } from '../../../shared/bills'

/** Stores what `detectBills` finds as `proposed` bills and returns them; known match keys (dismissed too) are skipped. */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const db = useDB()
  const [txns, known] = await Promise.all([loadTxns(user.id), loadBills(user.id)])
  const proposals = detectBills(txns, known, today())
  if (!proposals.length) return []
  const rows = await db.insert(bills)
    .values(proposals.map(({ txnIds: _, ...p }) => ({ ...p, id: uuidv7(), userId: user.id, status: 'proposed' })))
    .returning()
  return rows.map(toBill)
})
