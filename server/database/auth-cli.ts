// Config entry for `pnpm auth:schema`: the Better Auth CLI reads an export named `auth`.
import { createAuth } from '../utils/auth'
import { createDB } from '../utils/db'

export const auth = createAuth(createDB('memory://'), 'schema-generation-only-never-signs-a-session')
