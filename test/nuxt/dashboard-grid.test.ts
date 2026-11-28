import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import DashboardGrid from '~/components/dashboard/DashboardGrid.vue'

type Layout = { id: string, visible: boolean }[]
const initial: Layout = [{ id: 'account-balances', visible: true }, { id: 'savings-jars', visible: true }, { id: 'month-in-out', visible: true }]
const state = { puts: [] as Layout[], outcomes: [] as ('ok' | 'fail')[], gates: [] as (() => void)[] }

// One handler for both methods (registering a path twice replaces the first). PUTs wait for the test
// to release them, so edits can overlap an in-flight save.
registerEndpoint('/api/dashboards/personal', async (event: { method: string, web?: { request?: Request } }) => {
  if (event.method !== 'PUT') return initial
  state.puts.push(await event.web!.request!.json())
  await new Promise<void>(r => state.gates.push(r))
  if (state.outcomes.shift() === 'fail') throw Object.assign(new Error('boom'), { statusCode: 500 })
  return null
})

async function mountGrid() {
  return mountSuspended(DashboardGrid, { props: { context: 'personal', kind: 'personal', editing: true }, attachTo: document.body })
}

beforeEach(() => Object.assign(state, { puts: [], outcomes: [], gates: [] }))

const btn = (label: string, row: number) => document.querySelectorAll<HTMLElement>(`button[aria-label="${label}"]`)[row]!
const titles = () => [...document.querySelectorAll('section h2')].map(h => h.textContent)
const release = async () => {
  await vi.waitFor(() => expect(state.gates).toHaveLength(1)) // the endpoint has received the PUT
  state.gates.shift()!()
  await flushPromises()
}

describe('DashboardGrid saving', () => {
  it('reverts to the last confirmed layout and warns when the PUT fails', async () => {
    const w = await mountGrid()
    state.outcomes.push('fail')
    btn('Sposta giù', 0).click()
    await flushPromises()
    expect(titles()).toEqual(['Salvadanai', 'Saldo per conto', 'Entrate/uscite del mese'])
    await release()
    await vi.waitFor(() => expect(titles()).toEqual(['Saldo per conto', 'Salvadanai', 'Entrate/uscite del mese']))
    expect(document.querySelector('[role="alert"]')?.textContent).toContain('Impossibile salvare')
    w.unmount()
  })

  it('coalesces overlapping edits: first PUT fails, the latest layout is sent and shown', async () => {
    const w = await mountGrid()
    state.outcomes.push('fail', 'ok')
    btn('Sposta giù', 0).click() // PUT 1, in flight
    await flushPromises()
    btn('Sposta su', 2).click() // second edit while PUT 1 is pending
    await flushPromises()
    await vi.waitFor(() => expect(state.puts).toHaveLength(1))
    await release() // PUT 1 fails, but a newer edit is queued: no revert
    await vi.waitFor(() => expect(state.puts).toHaveLength(2))
    await release()
    await vi.waitFor(() => expect(titles()).toEqual(['Salvadanai', 'Entrate/uscite del mese', 'Saldo per conto']))
    const latest = [{ id: 'savings-jars', visible: true }, { id: 'month-in-out', visible: true }, { id: 'account-balances', visible: true }]
    expect(state.puts[1]).toEqual(latest)
    expect(titles()).toEqual(['Salvadanai', 'Entrate/uscite del mese', 'Saldo per conto'])
    expect(document.querySelector('[role="alert"]')).toBeNull()
    w.unmount()
  })
})
