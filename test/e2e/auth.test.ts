import { rmSync } from 'node:fs'
import { $fetch, fetch, setup } from '@nuxt/test-utils/e2e'
import { afterAll, describe, expect, it } from 'vitest'
import { env, seedDir } from './helpers'

// PGlite is single-process: seed the dir before the server opens it.
const { dir, url } = await seedDir()

describe('auth', async () => {
  await setup({ env: env(url) })

  it('401s /api/me without a session', async () => {
    const res = await fetch('/api/me')
    expect(res.status).toBe(401)
    expect(res.headers.get('content-type')).toContain('json')
  })

  afterAll(() => rmSync(dir, { recursive: true, force: true }))

  it.each(['/API/me', '/api%2Fme', '/api/me/', '/api/me?x=1'])('does not serve user data at %s without a session', async (path) => {
    const res = await fetch(path)
    expect(res.status).toBe(401)
  })

  it('refuses sign-up', async () => {
    const res = await fetch('/api/auth/sign-up/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'x@y.it', password: 'pw-long-enough', name: 'X' })
    })
    expect(res.status).toBeGreaterThanOrEqual(400)
  })

  it('signs in the seeded user and serves /api/me', async () => {
    const res = await fetch('/api/auth/sign-in/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'me@uno.it', password: 'pw-long-enough' })
    })
    expect(res.status).toBe(200)
    const cookie = res.headers.getSetCookie().map(c => c.split(';')[0]).join('; ')
    const me = await $fetch<{ email: string }>('/api/me', { headers: { cookie } })
    expect(me.email).toBe('me@uno.it')
  })
})
