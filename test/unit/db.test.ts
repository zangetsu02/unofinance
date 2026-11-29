import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { sql } from 'drizzle-orm'
import { describe, expect, it, vi } from 'vitest'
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
