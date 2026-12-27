import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { eq, sql } from 'drizzle-orm'
import { describe, expect, it, vi } from 'vitest'
import { v7 as uuidv7 } from 'uuid'
import { accounts, bills, clients, imports, jarMoves, jars, projects, resourcePayments, resources, transactions, transfers, user } from '../../server/database/schema'
import { closeDB, createDB, migrateDB } from '../../server/utils/db'

describe('db', () => {
  it('runs queries on in-memory PGlite', async () => {
    const db = createDB('memory://')
    await migrateDB(db)
    const r = await db.execute(sql`select 1 as n`)
    expect(r.rows[0]!.n).toBe(1)
    await closeDB(db)
  })

  it('persists on a pglite:<dir> and reopens after close', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'unofinance-db-'))
    try {
      const a = createDB(`pglite:${dir}`)
      await migrateDB(a)
      await a.execute(sql`create table t (n int)`)
      await a.execute(sql`insert into t values (7)`)
      await closeDB(a)
      const b = createDB(`pglite:${dir}`)
      const r = await b.execute(sql`select n from t`)
      expect(r.rows[0]!.n).toBe(7)
      await closeDB(b)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

describe('db fresh clone', () => {
  it('creates missing parent folders for pglite:<dir>', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'unofinance-db-'))
    try {
      const db = createDB(`pglite:${dir}/missing/nested/db`)
      await migrateDB(db)
      await closeDB(db)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

describe('db edge cases', () => {
  it('closeDB ends a pg pool exactly once', async () => {
    const db = createDB('postgres://u:p@localhost:1/x')
    const end = vi.spyOn(db.$client as { end: () => Promise<void> }, 'end')
    await closeDB(db)
    expect(end).toHaveBeenCalledTimes(1)
  })

  it('rejects an unsupported scheme', () => {
    expect(() => createDB('mysql://x')).toThrow(/Unsupported/)
  })
})

describe('projects schema', () => {
  it('cascades project deletion and round-trips dates', async () => {
    const db = createDB('memory://')
    await migrateDB(db)
    const [u, p, r] = [uuidv7(), uuidv7(), uuidv7()]
    await db.insert(user).values({ id: u, name: 'U', email: 'u@x.it', emailVerified: true })
    await db.insert(projects).values({ id: p, userId: u, name: 'P' })
    await db.insert(clients).values({ id: uuidv7(), userId: u, projectId: p, name: 'C', feeCents: 100, feeStartOn: '2026-01-31' })
    await db.insert(resources).values({ id: r, userId: u, projectId: p, kind: 'vps', name: 'R' })
    await db.insert(resourcePayments).values({ id: uuidv7(), userId: u, resourceId: r, amountCents: 5, paidOn: '2026-02-01', months: 12 })
    const [c] = await db.select().from(clients)
    expect(c!.feeStartOn).toBe('2026-01-31')
    expect(c!.offer).toBe('')
    await db.delete(projects)
    expect(await db.select().from(clients)).toHaveLength(0)
    expect(await db.select().from(resources)).toHaveLength(0)
    expect(await db.select().from(resourcePayments)).toHaveLength(0)
    await closeDB(db)
  })
})

describe('personal schema', () => {
  it('cascades import and account deletion', async () => {
    const db = createDB('memory://')
    await migrateDB(db)
    const [u, a, b, i, j] = [uuidv7(), uuidv7(), uuidv7(), uuidv7(), uuidv7()]
    await db.insert(user).values({ id: u, name: 'U', email: 'u@x.it', emailVerified: true })
    await db.insert(accounts).values([{ id: a, userId: u, name: 'A', kind: 'checking' }, { id: b, userId: u, name: 'B', kind: 'deposit' }])
    await db.insert(imports).values({ id: i, userId: u, accountId: a, fileName: 'f.csv', rowCount: 1 })
    const txn = (id: string, accountId: string, amountCents: number, importId: string | null) =>
      ({ id, userId: u, accountId, bookedOn: '2026-03-01', amountCents, description: 'X', origin: importId ? 'csv' : 'manual', importId, fingerprint: `2026-03-01|${amountCents}|X` })
    const [t1, t2, t3] = [uuidv7(), uuidv7(), uuidv7()]
    await db.insert(transactions).values([txn(t1, a, -100, i), txn(t2, b, 100, null), txn(t3, b, -5, null)])
    await db.insert(transfers).values({ id: uuidv7(), userId: u, kind: 'transfer', status: 'pending', outTxnId: t1, inTxnId: t2 })
    const [t] = await db.select().from(transactions).where(eq(transactions.id, t2))
    expect(t!.bookedOn).toBe('2026-03-01')
    expect(t!.note).toBe('')

    await db.delete(imports).where(eq(imports.id, i))
    expect((await db.select().from(transactions)).map(r => r.id).sort()).toEqual([t2, t3].sort())
    expect(await db.select().from(transfers)).toHaveLength(0)

    await db.insert(jars).values({ id: j, userId: u, accountId: b, name: 'J' })
    await db.insert(jarMoves).values({ id: uuidv7(), userId: u, jarId: j, amountCents: 50, movedOn: '2026-03-02' })
    await db.insert(bills).values({ id: uuidv7(), userId: u, name: 'N', kind: 'subscription', amountCents: 1299, amountMode: 'fixed', dueDay: 3, accountId: b, startOn: '2026-01-03', endMode: 'never', matchKey: 'N', status: 'active' })
    await db.delete(accounts).where(eq(accounts.id, b))
    expect(await db.select().from(transactions)).toHaveLength(0)
    expect(await db.select().from(jars)).toHaveLength(0)
    expect(await db.select().from(jarMoves)).toHaveLength(0)
    expect(await db.select().from(bills)).toHaveLength(0)
    await closeDB(db)
  })
})
