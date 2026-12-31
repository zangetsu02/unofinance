import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import DashboardGrid from '~/components/dashboard/DashboardGrid.vue'
import { personalDataKey, type PersonalSummary } from '~/composables/usePersonalData'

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

// The personal widgets read the summary the dashboard page provides; empty data is enough here.
const summary: PersonalSummary = {
  today: '2026-12-15', accounts: [], jars: [], trend: [], month: { month: '2026-12', incomeCents: 0, spendingCents: 0, categories: [] },
  bills: { overdue: [], thisMonth: [], next: [], subscriptionsMonthlyCents: 0, subscriptionsYearlyCents: 0 }
}

async function mountGrid() {
  return mountSuspended(DashboardGrid, {
    props: { context: 'personal', kind: 'personal', editing: true },
    global: { provide: { [personalDataKey as symbol]: ref(summary) } },
    attachTo: document.body
  })
}

beforeEach(() => Object.assign(state, { puts: [], outcomes: [], gates: [] }))

const btn = (label: string, row: number) => document.querySelectorAll<HTMLElement>(`button[aria-label="${label}"]`)[row]!
const titles = () => [...document.querySelectorAll('section h2')].map(h => h.textContent)
const release = async () => {
  await vi.waitFor(() => expect(state.gates).toHaveLength(1)) // the endpoint has received the PUT
  state.gates.shift()!()
  await flushPromises()
}

describe('DashboardGrid widgets', () => {
  it('renders the real personal widgets from the provided summary', async () => {
    const w = await mountSuspended(DashboardGrid, {
      props: { context: 'personal', kind: 'personal', editing: false },
      global: { provide: { [personalDataKey as symbol]: ref(summary) } },
      attachTo: document.body
    })
    expect(document.body.textContent).toContain('Nessun conto')
    expect(document.body.textContent).not.toContain('Disponibile con il piano')
    w.unmount()
  })
})

describe('DashboardGrid customising', () => {
  it('hides a widget in place, faded, and saves it as not visible', async () => {
    const w = await mountGrid()
    state.outcomes.push('ok')
    const eye = document.querySelector<HTMLElement>('button[aria-label="Mostra Salvadanai"]')!
    expect(eye.getAttribute('aria-pressed')).toBe('true')
    eye.click()
    await release()
    expect(state.puts[0]).toEqual([{ id: 'account-balances', visible: true }, { id: 'savings-jars', visible: false }, { id: 'month-in-out', visible: true }])
    expect(titles()).toEqual(['Saldo per conto', 'Salvadanai', 'Entrate/uscite del mese'])
    expect(eye.getAttribute('aria-pressed')).toBe('false')
    expect(document.querySelector('[data-id="savings-jars"] > section')!.classList).toContain('opacity-40')
    w.unmount()
  })
})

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
