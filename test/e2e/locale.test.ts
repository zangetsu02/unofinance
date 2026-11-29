import { $fetch, setup } from '@nuxt/test-utils/e2e'
import { describe, expect, it } from 'vitest'

describe('locale SSR', async () => {
  await setup({ env: { NUXT_DATABASE_URL: 'memory://', NUXT_BETTER_AUTH_SECRET: 'e2e-secret-that-is-at-least-32-chars-long' } })
  const page = (headers: Record<string, string>) => $fetch<string>('/sign-in', { headers })

  it('uses the cookie', async () => {
    const html = await page({ cookie: 'uf-locale=en' })
    expect(html).toMatch(/<html[^>]*lang="en"/)
    expect(html).toContain('Sign in to UnoFinance')
  })

  it('detects Accept-Language when there is no cookie', async () => {
    const html = await page({ 'accept-language': 'en-US,en;q=0.9' })
    expect(html).toMatch(/<html[^>]*lang="en"/)
    expect(html).toContain('Sign in to UnoFinance')
  })

  it('falls back to Italian for an unknown cookie or no hints', async () => {
    for (const h of [{ cookie: 'uf-locale=xx' }, {}]) {
      const html = await page(h)
      expect(html).toMatch(/<html[^>]*lang="it"/)
      expect(html).toContain('Accedi a UnoFinance')
    }
  })

  it('sets lang on the error page too', async () => {
    const res = await $fetch<string>('/no-such-page', { headers: { cookie: 'uf-locale=en' }, ignoreResponseError: true })
    expect(res).toMatch(/<html[^>]*lang="en"/)
  })
})
