import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { closeDB, createDB, migrateDB, type Database } from '../../server/utils/db'
import { createAuth, createUser } from '../../server/utils/auth'

describe('createUser', () => {
  let db: Database
  beforeAll(async () => {
    db = createDB('memory://')
    await migrateDB(db)
  })
  afterAll(() => closeDB(db))

  it('rejects a short password', async () => {
    await expect(createUser(db, 'a@b.it', 'short', 'A')).rejects.toThrow('password must be 8-128 chars')
  })

  it('refuses a missing or short secret', () => {
    expect(() => createAuth(db, '')).toThrow('NUXT_BETTER_AUTH_SECRET')
    expect(() => createAuth(db, 'x'.repeat(31))).toThrow('NUXT_BETTER_AUTH_SECRET')
  })

  it('creates the single user, then refuses a second one', async () => {
    const user = await createUser(db, ' A@B.it ', 'pw-long-enough', 'A')
    expect(user.email).toBe('a@b.it')
    await expect(createUser(db, 'c@d.it', 'pw-long-enough', 'C')).rejects.toThrow('a user already exists')
  })
})
