import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import ContextSwitcher from '~/components/ContextSwitcher.vue'

const projects = [
  { id: 'a1', name: 'Con Marco', createdAt: '2026-11-01' },
  { id: 'b2', name: 'Personale', createdAt: '2026-11-02' }
]
registerEndpoint('/api/me', () => ({ id: 'u', email: 'me@uno.it', name: 'Me' }))
registerEndpoint('/api/projects', { method: 'GET', handler: () => projects })
const created = vi.fn()
registerEndpoint('/api/projects', {
  method: 'POST',
  handler: async (event) => {
    // The test endpoint's h3 event exposes the raw body only as a web stream.
    const { name } = await new Response((event as unknown as { _requestBody: ReadableStream })._requestBody).json()
    created(name)
    return { id: 'c3', name, createdAt: '2026-11-28' }
  }
})

async function openMenu() {
  const wrapper = await mountSuspended(ContextSwitcher, { attachTo: document.body })
  await wrapper.get('button').trigger('click')
  await flushPromises()
  return wrapper
}
const items = () => [...document.querySelectorAll('[role="menuitem"]')] as HTMLElement[]

describe('ContextSwitcher', () => {
  it('lists personal finance first, then projects in order', async () => {
    const wrapper = await openMenu()
    expect(items().map(i => i.textContent?.trim())).toEqual(['Finanze personali', 'Con Marco', 'Personale', 'Nuovo progetto'])
    wrapper.unmount()
  })

  it('navigates to the chosen project', async () => {
    const wrapper = await openMenu()
    items().find(i => i.textContent?.includes('Con Marco'))!.click()
    await flushPromises()
    await vi.waitFor(() => expect(useRouter().currentRoute.value.path).toBe('/p/a1'))
    wrapper.unmount()
  })

  it('creates a project from the dialog', async () => {
    const wrapper = await openMenu()
    items().find(i => i.textContent?.includes('Nuovo progetto'))!.click()
    await flushPromises()
    const input = document.querySelector('input[name="name"]') as HTMLInputElement
    input.value = 'Nuovo cliente'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    ;(input.form!.querySelector('button[type=submit]') as HTMLButtonElement).click()
    await flushPromises()
    await vi.waitFor(() => expect(created).toHaveBeenCalledWith('Nuovo cliente'))
    await vi.waitFor(() => expect(useRouter().currentRoute.value.path).toBe('/p/c3'))
    wrapper.unmount()
  })
})
