import { mockNuxtImport, mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ContextSwitcher from '~/components/ContextSwitcher.vue'

// createProject only records calls; `impl` answers. A vi.fn returning a rejected promise
// would be reported as unhandled by vitest even though the component catches it.
const { createProject, state } = vi.hoisted(() => ({ createProject: vi.fn(), state: { impl: async (_: string): Promise<unknown> => ({}) } }))
mockNuxtImport('useContexts', () => () => ({
  contexts: ref([
    { id: 'personal', label: 'Finanze personali', to: '/personal' },
    { id: 'project:a1', label: 'Con Marco', to: '/p/a1' },
    { id: 'project:b2', label: 'Personale', to: '/p/b2' }
  ]),
  current: computed(() => 'personal'),
  createProject: (name: string) => (createProject(name), state.impl(name))
}))
registerEndpoint('/api/me', () => ({ id: 'u', email: 'me@uno.it', name: 'Me' }))

beforeEach(() => createProject.mockReset())

async function openMenu() {
  const wrapper = await mountSuspended(ContextSwitcher, { attachTo: document.body })
  await wrapper.get('button').trigger('click')
  await flushPromises()
  return wrapper
}
const items = () => [...document.querySelectorAll('[role="menuitem"]')] as HTMLElement[]

async function openDialogAndSubmit(value: string) {
  const wrapper = await openMenu()
  items().find(i => i.textContent?.includes('Nuovo progetto'))!.click()
  await flushPromises()
  const input = document.querySelector('input[name="name"]') as HTMLInputElement
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  ;(input.form!.querySelector('button[type=submit]') as HTMLButtonElement).click()
  await flushPromises()
  return wrapper
}
const fieldError = () => document.querySelector('[data-slot="field-error"]')?.textContent?.trim()

describe('ContextSwitcher', () => {
  it('lists personal finance first, then projects in order', async () => {
    const wrapper = await openMenu()
    expect(items().map(i => i.textContent?.trim())).toEqual(['Finanze personali', 'Con Marco', 'Personale', 'Tutti i progetti', 'Nuovo progetto'])
    wrapper.unmount()
  })

  it('navigates to the chosen project', async () => {
    const wrapper = await openMenu()
    items().find(i => i.textContent?.includes('Con Marco'))!.click()
    await vi.waitFor(() => expect(useRouter().currentRoute.value.path).toBe('/p/a1'))
    wrapper.unmount()
  })

  it('opens the dialog without an error', async () => {
    const wrapper = await openMenu()
    items().find(i => i.textContent?.includes('Nuovo progetto'))!.click()
    await flushPromises()
    expect(document.querySelector('input[name="name"]')).not.toBeNull()
    expect(document.querySelector('[data-slot="field-error"]')).toBeNull()
    wrapper.unmount()
  })

  it('creates a project with the trimmed name', async () => {
    state.impl = async () => ({ id: 'c3', name: 'Nuovo cliente', createdAt: '2026-11-28' })
    const wrapper = await openDialogAndSubmit('  Nuovo cliente  ')
    expect(createProject).toHaveBeenCalledOnce()
    expect(createProject).toHaveBeenCalledWith('Nuovo cliente')
    await vi.waitFor(() => expect(useRouter().currentRoute.value.path).toBe('/p/c3'))
    wrapper.unmount()
  })

  it.each([
    ['   ', 'Inserisci un nome'],
    ['x'.repeat(61), 'Massimo 60 caratteri']
  ])('rejects %j without calling the api', async (value, message) => {
    const wrapper = await openDialogAndSubmit(value)
    expect(createProject).not.toHaveBeenCalled()
    expect(fieldError()).toBe(message)
    wrapper.unmount()
  })

  it.each([
    [{ statusCode: 400 }, 'Nome non valido: da 1 a 60 caratteri'],
    [{ statusCode: 500 }, 'Impossibile creare il progetto, riprova']
  ])('maps a server failure %j', async (err, message) => {
    state.impl = async () => { throw err }
    const wrapper = await openDialogAndSubmit('Ok')
    expect(fieldError()).toBe(message)
    wrapper.unmount()
  })
})
