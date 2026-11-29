import { existsSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { drizzle as drizzlePglite, type PgliteDatabase } from 'drizzle-orm/pglite'
import { migrate as migratePglite } from 'drizzle-orm/pglite/migrator'
import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres'
import { migrate as migratePg } from 'drizzle-orm/node-postgres/migrator'
import pg from 'pg'
import * as schema from '../database/schema'

// Both drivers share the query API; node-postgres is cast to the PGlite type.
export type Database = PgliteDatabase<typeof schema> & { $client: PGlite | pg.Pool }

const DEFAULT_URL = 'pglite:.data/db'
// Dev/tests run from the repo; a built app has them copied next to index.mjs (nuxt.config hook).
const migrationsCandidates = () => [
  join(process.cwd(), 'server/database/migrations'),
  join(dirname(process.argv[1] ?? ''), 'migrations')
]

/** memory:// | pglite:<dir> | postgres(ql):// ; empty means pglite:.data/db. */
export function createDB(url?: string): Database {
  const u = url || DEFAULT_URL
  if (u === 'memory://') return drizzlePglite({ client: new PGlite(), schema })
  if (u.startsWith('pglite:')) {
    const dir = u.slice('pglite:'.length)
    mkdirSync(dir, { recursive: true })
    return drizzlePglite({ client: new PGlite(dir), schema })
  }
  if (/^postgres(ql)?:\/\//.test(u)) {
    const pool = new pg.Pool({ connectionString: u })
    pool.on('error', e => console.error('[db] pool error:', e))
    return drizzlePg({ client: pool, schema }) as unknown as Database
  }
  throw new Error(`Unsupported database URL scheme: ${u.split(':')[0]}`)
}

export async function closeDB(db: Database): Promise<void> {
  if (db.$client instanceof PGlite) await db.$client.close()
  else await db.$client.end()
}

export async function migrateDB(db: Database): Promise<void> {
  const migrationsFolder = migrationsCandidates().find(d => existsSync(join(d, 'meta/_journal.json')))
  if (!migrationsFolder) throw new Error(`Migrations not found in: ${migrationsCandidates().join(', ')}`)
  if (db.$client instanceof PGlite) await migratePglite(db, { migrationsFolder })
  else await migratePg(db as never, { migrationsFolder })
}

// On globalThis so a dev reload reuses the instance instead of opening the same PGlite dir twice.
const KEY = Symbol.for('unofinance.db')
type G = { [KEY]?: Database }
export function useDB(): Database {
  const g = globalThis as G
  return g[KEY] ??= createDB(useRuntimeConfig().databaseUrl)
}

export async function releaseDB(): Promise<void> {
  const g = globalThis as G
  const db = g[KEY]
  g[KEY] = undefined
  if (db) await closeDB(db)
}
