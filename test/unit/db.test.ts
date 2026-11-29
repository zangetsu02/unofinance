import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { sql } from 'drizzle-orm'
import { describe, expect, it, vi } from 'vitest'
import { v7 as uuidv7 } from 'uuid'
import { clients, projects, resourcePayments, resources, user } from '../../server/database/schema'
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
