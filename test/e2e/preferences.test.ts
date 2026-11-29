import { $fetch, setup } from '@nuxt/test-utils/e2e'
import { describe, expect, it } from 'vitest'
import { env } from './helpers'

describe('preferences SSR', async () => {
  await setup({ env: env('memory://') })
  const root = async (cookie?: string) => (await $fetch<string>('/sign-in', { headers: cookie ? { cookie } : {} })).match(/<html[^>]*>/)![0]

  it('renders the saved values on <html>', async () => {
    const tag = await root('uf-theme=light; uf-accent=ambra')
    expect(tag).toContain('data-theme="light"')
    expect(tag).toContain('data-accent="ambra"')
  })

  it('falls back to dark and grafite for missing or unknown values', async () => {
    for (const tag of [await root(), await root('uf-theme=neon; uf-accent=pink')]) {
      expect(tag).toContain('data-theme="dark"')
      expect(tag).toContain('data-accent="grafite"')
    }
  })
})
