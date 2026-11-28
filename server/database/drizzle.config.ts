import { defineConfig } from 'drizzle-kit'

const url = process.env.NUXT_DATABASE_URL || process.env.DATABASE_URL || 'pglite:.data/db'
const isPg = /^postgres(ql)?:\/\//.test(url)

export default defineConfig({
  dialect: 'postgresql',
  schema: './server/database/schema/index.ts',
  out: './server/database/migrations',
  ...(isPg
    ? { dbCredentials: { url } }
    : { driver: 'pglite' as const, dbCredentials: { url: url === 'memory://' ? 'memory://' : url.replace(/^pglite:/, '') } })
})
