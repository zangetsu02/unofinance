import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { closeDB, createDB, migrateDB, type Database } from '../../server/utils/db'
import { createUser } from '../../server/utils/auth'

describe('createUser', () => {
  let db: Database
  beforeAll(async () => {
    db = createDB('memory://')
    await migrateDB(db)
  })
  afterAll(() => closeDB(db))

  it('creates the single user, then refuses a second one', async () => {
    const user = await createUser(db, 'a@b.it', 'pw-long-enough', 'A')
    expect(user.email).toBe('a@b.it')
    await expect(createUser(db, 'c@d.it', 'pw-long-enough', 'C')).rejects.toThrow('a user already exists')
  })
})
