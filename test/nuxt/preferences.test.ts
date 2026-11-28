import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '~/app.vue'
import { createPreferencesUi } from '~/composables/usePreferencesUi'

registerEndpoint('/api/me', () => ({ id: 'u', email: 'me@uno.it', name: 'Me' }))
registerEndpoint('/api/projects', () => [])

const html = document.documentElement
const cookie = (n: string) => document.cookie.split('; ').find(c => c.startsWith(`${n}=`))?.split('=')[1]
afterEach(() => ['uf-theme', 'uf-accent'].forEach(n => (document.cookie = `${n}=; max-age=0; path=/`)))
const choose = (label: string) =>
  ([...document.querySelectorAll('[role="radio"]')] as HTMLElement[]).find(b => b.closest('label, [data-slot="segmented-control"]')?.textContent?.includes(label) && (b.textContent?.includes(label) || b.closest('label')?.textContent?.includes(label)))!.click()

describe('preferences', () => {
  it('reads the saved values from the request cookie and ignores unknown ones', () => {
    document.cookie = 'uf-accent=ambra; path=/'
    document.cookie = 'uf-theme=neon; path=/'
    const p = createPreferencesUi(null) // in the browser the storage reads document.cookie
    expect(p.accent.get().value).toBe('ambra')
    expect(p.theme.get().value).toBe('system')
  })

  it('choosing Chiaro and Ambra sets the attributes and writes the cookies', async () => {
    const w = await mountSuspended(App, { route: '/settings', attachTo: document.body })
    expect(html.dataset.theme).toBe('dark')
    expect(html.dataset.accent).toBe('grafite')
    choose('Chiaro')
    await flushPromises()
    await vi.waitFor(() => expect(html.dataset.theme).toBe('light'))
    expect(cookie('uf-theme')).toBe('light')
    choose('Ambra')
    await flushPromises()
    await vi.waitFor(() => expect(html.dataset.accent).toBe('ambra'))
    expect(cookie('uf-accent')).toBe('ambra')
    w.unmount()
  })
})
