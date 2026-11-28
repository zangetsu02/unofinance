import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import App from '~/app.vue'

registerEndpoint('/api/me', () => ({ id: 'u', email: 'me@uno.it', name: 'Me' }))
registerEndpoint('/api/projects', () => [{ id: 'a1', name: 'Con Marco' }, { id: 'b2', name: 'Altro' }])

const press = (key: string, extra: KeyboardEventInit = {}, target: EventTarget = document.body) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra }))
const input = () => document.querySelector('input[role="combobox"]') as HTMLInputElement | null
const options = () => [...document.querySelectorAll('[role="option"]')].filter(o => !(o as HTMLElement).hidden && !o.closest('[hidden]')).map(o => o.textContent?.replace(/\s+/g, ' ').trim())

describe('command palette', () => {
  it('opens with Ctrl K, filters by typing and navigates with Enter', async () => {
    const w = await mountSuspended(App, { route: '/personal', attachTo: document.body })
    await vi.waitFor(() => expect(document.querySelector('#context-switcher')).toBeTruthy())
    press('k', { ctrlKey: true })
    await vi.waitFor(() => expect(input()).toBeTruthy())
    expect(options().length).toBeGreaterThan(3)

    input()!.value = 'marco'
    input()!.dispatchEvent(new Event('input', { bubbles: true }))
    await vi.waitFor(() => expect(options()).toEqual(['Con Marco › Dashboard']))

    input()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await vi.waitFor(() => expect(useRouter().currentRoute.value.path).toBe('/p/a1'))
    await vi.waitFor(() => expect(input()).toBeNull())

    // g d from the project goes to its dashboard; ? opens the help.
    await useRouter().push('/settings')
    await useRouter().push('/p/b2')
    press('g')
    press('d')
    await vi.waitFor(() => expect(useRouter().currentRoute.value.path).toBe('/p/b2'))
    press('?')
    await vi.waitFor(() => expect(document.body.textContent).toContain('Scorciatoie da tastiera'))
    await flushPromises()
    w.unmount()
  })
})
