import type { H3Event } from 'h3'
import { betterAuth, type User } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { v7 as uuidv7 } from 'uuid'
import * as schema from '../database/schema'
import { useDB, type Database } from './db'

export type { User }

export const createAuth = (db: Database, secret?: string, baseURL?: string) => betterAuth({
  baseURL,
  trustedOrigins: baseURL ? [baseURL] : [],
  secret,
  database: drizzleAdapter(db, { provider: 'pg', schema }),
  advanced: { database: { generateId: () => uuidv7() } },
  emailAndPassword: { enabled: true, disableSignUp: true }
})

export type ServerAuth = ReturnType<typeof createAuth>

let serverAuth: ServerAuth | undefined
export function useServerAuth(): ServerAuth {
  if (!serverAuth) {
    const config = useRuntimeConfig()
    serverAuth = createAuth(useDB(), config.betterAuthSecret, config.public.baseURL || undefined)
  }
  return serverAuth
}

export const getAuthSession = (event: H3Event) => useServerAuth().api.getSession({ headers: event.headers })

export async function requireUser(event: H3Event): Promise<User> {
  const user = event.context.user ?? (await getAuthSession(event))?.user
  if (!user) throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  return user
}

/** Creates the one and only user, with a credential account Better Auth can sign in with. */
export async function createUser(db: Database, email: string, password: string, name: string): Promise<User> {
  if (await db.query.user.findFirst({ columns: { id: true } })) throw new Error('a user already exists')
  // The secret only signs sessions; hashing and the adapter do not use it.
  const ctx = await createAuth(db, 'user-create-only-not-used-for-sessions-xxxxxxxx', 'http://localhost').$context
  const hash = await ctx.password.hash(password)
  const user = await ctx.internalAdapter.createUser({ email: email.toLowerCase(), name, emailVerified: false })
  await ctx.internalAdapter.linkAccount({ userId: user.id, providerId: 'credential', accountId: user.id, password: hash })
  return user
}
