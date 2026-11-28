// pnpm user:create — creates the single user. Reads NUXT_DATABASE_URL like the app.
// Non-interactive: USER_EMAIL, USER_NAME, USER_PASSWORD env vars skip the prompts.
import { createInterface } from 'node:readline/promises'
import { stdin, stdout } from 'node:process'
import { createUser } from '../server/utils/auth'
import { closeDB, createDB, migrateDB } from '../server/utils/db'

const rl = createInterface({ input: stdin, output: stdout })
const ask = async (q: string, env?: string) => env || (await rl.question(q)).trim()

async function askHidden(q: string): Promise<string> {
  // Mute echo: readline writes typed chars through _writeToOutput.
  const r = rl as unknown as { _writeToOutput: (s: string) => void }
  const original = r._writeToOutput
  stdout.write(q)
  r._writeToOutput = () => {}
  try {
    return await rl.question('')
  } finally {
    r._writeToOutput = original
    stdout.write('\n')
  }
}

const db = createDB(process.env.NUXT_DATABASE_URL)
try {
  await migrateDB(db)
  const email = await ask('Email: ', process.env.USER_EMAIL)
  const name = await ask('Name: ', process.env.USER_NAME)
  const password = process.env.USER_PASSWORD || await askHidden('Password: ')
  if (!email || !name || password.length < 8) throw new Error('email, name and a password of 8+ chars are required')
  const user = await createUser(db, email, password, name)
  console.log(`Created ${user.email}`)
} catch (e) {
  console.error((e as Error).message)
  process.exitCode = 1
} finally {
  rl.close()
  await closeDB(db)
}
