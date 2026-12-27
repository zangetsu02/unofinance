import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fetch } from '@nuxt/test-utils/e2e'
import { v7 as uuidv7 } from 'uuid'
import { closeDB, createDB, migrateDB } from '../../server/utils/db'
import { createUser } from '../../server/utils/auth'
import { accounts, categories, clients, projects, resourcePayments, resources, rules, transactions, user } from '../../server/database/schema'

export const SECRET = 'e2e-secret-that-is-at-least-32-chars-long'
export const env = (url: string) => ({ NUXT_DATABASE_URL: url, NUXT_BETTER_AUTH_SECRET: SECRET })

/** Seeds a temp PGlite dir (single-process: before the server opens it) with the user me@uno.it. */
export async function seedDir(opts: { foreignProject?: boolean, foreignPersonal?: boolean } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'unofinance-e2e-'))
  const url = `pglite:${dir}`
  const seed = createDB(url)
  await migrateDB(seed)
  await createUser(seed, 'me@uno.it', 'pw-long-enough', 'Me')
  const foreignId = uuidv7()
  const foreignClientId = uuidv7()
  const foreignResourceId = uuidv7()
  const foreignPaymentId = uuidv7()
  const foreignAccountId = uuidv7()
  const foreignTxnId = uuidv7()
  const foreignCategoryId = uuidv7()
  const foreignRuleId = uuidv7()
  // createUser allows only one user, so the second one is inserted directly.
  if (opts.foreignProject || opts.foreignPersonal) await seed.insert(user).values({ id: 'other', name: 'Other', email: 'other@uno.it' })
  if (opts.foreignProject) {
    await seed.insert(projects).values({ id: foreignId, userId: 'other', name: 'Altrui' })
    await seed.insert(clients).values({ id: foreignClientId, userId: 'other', projectId: foreignId, name: 'Loro', feeCents: 1000, feeStartOn: '2026-01-01' })
    await seed.insert(resources).values({ id: foreignResourceId, userId: 'other', projectId: foreignId, kind: 'vps', name: 'Loro VPS' })
    await seed.insert(resourcePayments).values({ id: foreignPaymentId, userId: 'other', resourceId: foreignResourceId, amountCents: 1200, paidOn: '2026-01-01', months: 12 })
  }
  if (opts.foreignPersonal) {
    await seed.insert(accounts).values({ id: foreignAccountId, userId: 'other', name: 'Loro conto', kind: 'checking', openingCents: 5000 })
    await seed.insert(categories).values({ id: foreignCategoryId, userId: 'other', name: 'Loro', kind: 'expense' })
    await seed.insert(transactions).values({ id: foreignTxnId, userId: 'other', accountId: foreignAccountId, bookedOn: '2026-01-15', amountCents: -700, description: 'ESSELUNGA LORO', origin: 'manual', fingerprint: '2026-01-15|-700|ESSELUNGA LORO' })
    await seed.insert(rules).values({ id: foreignRuleId, userId: 'other', pattern: 'ESSELUNGA', direction: 'out', categoryId: foreignCategoryId })
  }
  await closeDB(seed)
  return { dir, url, foreignId, foreignClientId, foreignResourceId, foreignPaymentId, foreignAccountId, foreignTxnId, foreignCategoryId, foreignRuleId }
}

export async function login(): Promise<string> {
  const res = await fetch('/api/auth/sign-in/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'me@uno.it', password: 'pw-long-enough' })
  })
  return res.headers.getSetCookie().map(c => c.split(';')[0]).join('; ')
}
