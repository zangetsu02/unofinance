import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '~/app.vue'

registerEndpoint('/api/me', () => ({ id: 'u', email: 'me@uno.it', name: 'Me' }))
registerEndpoint('/api/projects', () => [])

const html = document.documentElement
afterEach(() => ['uf-theme', 'uf-accent'].forEach(n => (document.cookie = `${n}=; max-age=0; path=/`)))
const mockScheme = (scheme: 'light' | 'dark') => vi.spyOn(window, 'matchMedia').mockImplementation(q => ({ matches: q.includes(scheme), media: q, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList)
const click = (el: Element | null | undefined) => (el as HTMLElement).click()
const segment = (label: string) => [...document.querySelectorAll('[data-slot="segmented-control-item"]')].find(b => b.textContent?.trim() === label)
const radio = (label: string) => [...document.querySelectorAll('label')].find(l => l.textContent?.trim() === label)?.querySelector('[role="radio"]')
const nameOf = (el: Element) => el.getAttribute('aria-labelledby')!.split(' ').map(id => document.getElementById(id)?.textContent?.trim()).join(' ')

// The nuxt app is shared by the tests of this file and the preferences are created once per app,
// so the cookie-seeded render must come first.
describe('preferences', () => {
  it('renders the saved accent from the cookie and ignores an unknown theme', async () => {
    document.cookie = 'uf-accent=ambra; path=/'
    document.cookie = 'uf-theme=neon; path=/'
    const mm = mockScheme('dark')
    const w = await mountSuspended(App, { route: '/settings', attachTo: document.body })
    await vi.waitFor(() => expect(html.dataset.accent).toBe('ambra'))
    expect(html.dataset.theme).toBe('dark')
    expect(html.dataset.themeChoice).toBe('system')
    mm.mockRestore()
    w.unmount()
  })

  it('names the theme and accent groups', async () => {
    const w = await mountSuspended(App, { route: '/settings', attachTo: document.body })
    expect(nameOf(document.querySelector('[data-slot="segmented-control"]')!)).toBe('Tema')
    expect(nameOf(document.querySelector('[data-slot="radio-group"]')!)).toBe('Accento')
    w.unmount()
  })

  it('resolves system to light on the first tick when the OS prefers light', async () => {
    const mm = mockScheme('light')
    const w = await mountSuspended(App, { route: '/settings', attachTo: document.body })
    await vi.waitFor(() => expect(html.dataset.theme).toBe('light'))
    expect(html.dataset.themeChoice).toBe('system')
    mm.mockRestore()
    w.unmount()
  })

  it('writes year-long lax cookies and updates the attributes from the real controls', async () => {
    const w = await mountSuspended(App, { route: '/settings', attachTo: document.body })
    const writes: string[] = []
    const set = vi.spyOn(document, 'cookie', 'set').mockImplementation((v: string) => {
      writes.push(v)
    })
    click(segment('Chiaro'))
    click(radio('Smeraldo'))
    await flushPromises()
    await vi.waitFor(() => expect(html.dataset.theme).toBe('light'))
    await vi.waitFor(() => expect(html.dataset.accent).toBe('smeraldo'))
    set.mockRestore()
    for (const [name, value] of [['uf-theme', 'light'], ['uf-accent', 'smeraldo']]) {
      const w = writes.find(c => c.startsWith(`${name}=`))!
      expect(w).toContain(`${name}=${value}`)
      expect(w).toMatch(/max-age=31536000/i)
      expect(w).toMatch(/samesite=lax/i)
    }
    w.unmount()
  })
})
