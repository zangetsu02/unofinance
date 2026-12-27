import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '~/app.vue'

registerEndpoint('/api/me', () => ({ id: 'u', email: 'me@uno.it', name: 'Me' }))
registerEndpoint('/api/projects', () => [])

afterEach(() => (document.cookie = 'uf-locale=; max-age=0; path=/'))

describe('locale', () => {
  it('switches the copy to English from settings and writes uf-locale', async () => {
    const w = await mountSuspended(App, { route: '/settings', attachTo: document.body })
    expect(document.body.textContent).toContain('Impostazioni')
    const writes: string[] = []
    const set = vi.spyOn(document, 'cookie', 'set').mockImplementation((v: string) => {
      writes.push(v)
    })
    const en = [...document.querySelectorAll<HTMLElement>('[data-slot="segmented-control-item"]')].find(b => b.textContent?.trim() === 'English')
    en!.click()
    await flushPromises()
    // The English messages load lazily; the default 1 s wait is too short when the suite is busy.
    await vi.waitFor(() => {
      expect(document.body.textContent).toContain('Settings')
      expect(document.documentElement.lang).toBe('en')
    }, { timeout: 5000 })
    set.mockRestore()
    const c = writes.find(x => x.startsWith('uf-locale='))!
    expect(c).toContain('uf-locale=en')
    expect(c).toMatch(/samesite=lax/i)
    // @nuxtjs/i18n writes a one-year Expires rather than Max-Age.
    const days = (Date.parse(/expires=([^;]+)/i.exec(c)![1]!) - Date.now()) / 864e5
    expect(days).toBeGreaterThan(364)
    expect(days).toBeLessThan(366)
    w.unmount()
  })
})
