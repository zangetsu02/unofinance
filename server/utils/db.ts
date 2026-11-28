import { existsSync } from 'node:fs'
import { join } from 'node:path'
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
const migrationsFolder = join(process.cwd(), 'server/database/migrations')

/** memory:// | pglite:<dir> | postgres(ql):// ; empty means pglite:.data/db. */
export function createDB(url?: string): Database {
  const u = url || DEFAULT_URL
  if (u === 'memory://') return drizzlePglite({ client: new PGlite(), schema })
  if (u.startsWith('pglite:')) return drizzlePglite({ client: new PGlite(u.slice('pglite:'.length)), schema })
  if (/^postgres(ql)?:\/\//.test(u)) return drizzlePg({ client: new pg.Pool({ connectionString: u }), schema }) as unknown as Database
  throw new Error(`Unsupported database URL scheme: ${u.split(':')[0]}`)
}

export async function closeDB(db: Database): Promise<void> {
  await db.$client.end?.() ?? await (db.$client as PGlite).close()
}

export async function migrateDB(db: Database): Promise<void> {
  // drizzle-kit writes meta/_journal.json only once a migration exists.
  if (!existsSync(join(migrationsFolder, 'meta/_journal.json'))) return
  if (db.$client instanceof PGlite) await migratePglite(db, { migrationsFolder })
  else await migratePg(db as never, { migrationsFolder })
}

let instance: Database | undefined
export function useDB(): Database {
  return instance ??= createDB(useRuntimeConfig().databaseUrl)
}
