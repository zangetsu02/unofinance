import { and, eq } from 'drizzle-orm'
import { v7 as uuidv7 } from 'uuid'
import { importTemplates, imports, transactions } from '../../database/schema'
import { mapRows } from '../../../shared/csv'
import { chronoPositions } from '../../../shared/ledger'

const CHUNK = 1000 // rows per INSERT, well under the 65535 bind parameters of a statement

/** Re-parses the text and imports the chosen lines, then applies rules, stores transfer proposals and links bills, all in one DB transaction. */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const input = await readCsvInput(event, importInput, 'Invalid import')
  await getOwnedAccount(event, input.accountId)
  const db = useDB()
  if (input.templateId && !await db.query.importTemplates.findFirst({ where: and(eq(importTemplates.id, input.templateId), eq(importTemplates.userId, user.id)) })) {
    throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  }
  const wanted = new Set(input.lines)
  const picked = mapRows(input.text, input.options).rows.filter(r => wanted.has(r.line))
  if (picked.length !== wanted.size) throw createError({ statusCode: 400, statusMessage: 'Unknown lines' })

  const importId = uuidv7()
  const positions = chronoPositions(picked)
  const values = picked.map((r, i) => ({
    id: uuidv7(), userId: user.id, accountId: input.accountId, bookedOn: r.bookedOn, amountCents: r.amountCents,
    description: r.description, note: r.note, origin: 'csv', importId, fingerprint: r.fingerprint, position: positions[i]!
  }))
  const ids = values.map(v => v.id)
  const result = await db.transaction(async (tx) => {
    const [record] = await tx.insert(imports)
      .values({ id: importId, userId: user.id, accountId: input.accountId, templateId: input.templateId, fileName: input.fileName, rowCount: values.length })
      .returning({ id: imports.id, accountId: imports.accountId, fileName: imports.fileName, rowCount: imports.rowCount, createdAt: imports.createdAt })
    for (let i = 0; i < values.length; i += CHUNK) await tx.insert(transactions).values(values.slice(i, i + CHUNK))
    await applyRules(user.id, ids, tx)
    const proposedTransfers = await storeTransferProposals(user.id, tx)
    const matchedBills = await linkBills(user.id, ids, tx)
    return { import: record!, created: values.length, proposedTransfers, matchedBills }
  })
  setResponseStatus(event, 201)
  return result
})
