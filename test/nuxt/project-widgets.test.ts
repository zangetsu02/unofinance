import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, describe, expect, it } from 'vitest'
import type { Component } from 'vue'
import ProjectKpis from '~/components/dashboard/widgets/ProjectKpis.vue'
import ClientsTable from '~/components/dashboard/widgets/ClientsTable.vue'
import Resources from '~/components/dashboard/widgets/Resources.vue'
import Renewals from '~/components/dashboard/widgets/Renewals.vue'
import { projectDataKey, type ProjectData } from '~/composables/useProjectData'
import type { ProjectSummary, Resource } from '#shared/types'

const plain = (s: string | null | undefined) => (s ?? '').replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim()

const summary: ProjectSummary = {
  today: '2026-11-15',
  month: { month: '2026-11', revenueCents: 9000, costCents: 2325, marginCents: 6675 },
  year: {
    year: 2026,
    clients: [
      { clientId: 'c1', name: 'Bar Centrale', oneOffCents: 40000, feesCents: 18000, activeMonths: 9, totalCents: 58000 },
      { clientId: 'c2', name: 'Studio Ferri', oneOffCents: 80000, feesCents: 36000, activeMonths: 12, totalCents: 116000 }
    ],
    revenueCents: 174000,
    costCents: 27900,
    marginCents: 146100
  },
  renewals: [
    { resourceId: 'r2', name: 'bar-centrale.it', kind: 'domain', dueOn: '2026-12-03', status: 'soon' },
    { resourceId: 'r1', name: 'VPS Hostinger', kind: 'vps', dueOn: '2027-12-10', status: 'ok' }
  ]
}
const resources: Resource[] = [
  { id: 'r1', projectId: 'p1', kind: 'vps', name: 'VPS Hostinger', provider: 'Hostinger', deactivatedOn: null, payments: [{ id: 'x1', resourceId: 'r1', amountCents: 24000, paidOn: '2025-12-10', months: 24 }] },
  { id: 'r2', projectId: 'p1', kind: 'domain', name: 'bar-centrale.it', provider: 'Aruba', deactivatedOn: null, payments: [{ id: 'x2', resourceId: 'r2', amountCents: 1500, paidOn: '2025-12-03', months: 12 }] },
  { id: 'r3', projectId: 'p1', kind: 'storage', name: 'Old bucket', provider: 'AWS', deactivatedOn: '2026-10-01', payments: [{ id: 'x3', resourceId: 'r3', amountCents: 500, paidOn: '2026-01-01', months: 12 }] }
]

async function mount(widget: Component, data: Partial<ProjectData> = {}) {
  const value: ProjectData = { projectId: 'p1', summary, resources, ...data }
  return mountSuspended(widget, { global: { provide: { [projectDataKey as symbol]: ref(value) } }, attachTo: document.body })
}
// Row text without any whitespace: cells are adjacent elements, so their texts touch.
const rowsOf = (sel: string) => [...document.querySelectorAll(sel)].map(r => (r.textContent ?? '').replace(/\s/g, ''))
const dd = (label: string) => [...document.querySelectorAll('dt')].find(d => d.textContent?.trim() === label)!.nextElementSibling!

afterEach(async () => {
  await useNuxtApp().$i18n.setLocale('it')
  document.body.innerHTML = ''
})

describe('project widgets', () => {
  it('KPIs show the month in it with revenue, cost and margin tones, and the year line', async () => {
    const w = await mount(ProjectKpis)
    expect(plain(dd('Canoni del mese').textContent)).toBe('90,00 €')
    expect(dd('Canoni del mese').querySelector('.text-pos')).not.toBeNull()
    expect(plain(dd('Costi del mese').textContent)).toBe('-23,25 €')
    expect(dd('Costi del mese').querySelector('.text-neg')).not.toBeNull()
    expect(dd('Margine del mese').querySelector('.text-pos')).not.toBeNull()
    expect(plain(document.body.textContent)).toContain('2026: canoni 1.740,00 € · costi 279,00 € · margine 1.461,00 €')
    w.unmount()
  })

  it('KPIs format in en and colour a negative margin as negative', async () => {
    await useNuxtApp().$i18n.setLocale('en')
    const w = await mount(ProjectKpis, { summary: { ...summary, month: { month: '2026-11', revenueCents: 1000, costCents: 2500, marginCents: -1500 } } })
    expect(plain(dd('Revenue this month').textContent)).toBe('€10.00')
    expect(plain(dd('Margin this month').textContent)).toBe('-€15.00')
    expect(dd('Margin this month').querySelector('.text-neg')).not.toBeNull()
    w.unmount()
  })

  it('clients table sorts by year total and links to the clients page', async () => {
    const w = await mount(ClientsTable)
    expect(rowsOf('tbody tr')).toEqual(['StudioFerri800,00€360,00€1.160,00€', 'BarCentrale400,00€180,00€580,00€'])
    expect(document.querySelector('a[href="/p/p1/clients"]')).not.toBeNull()
    w.unmount()
  })

  it('resources lists active ones with this month\'s cost, in en', async () => {
    await useNuxtApp().$i18n.setLocale('en')
    const w = await mount(Resources)
    expect(rowsOf('li')).toEqual(['VPSHostingerHostinger€10.00', 'bar-centrale.itAruba€1.25'])
    expect(document.querySelector('a[href="/p/p1/resources"]')).not.toBeNull()
    w.unmount()
  })

  it('renewals show the urgent ones with their date', async () => {
    const w = await mount(Renewals)
    expect(rowsOf('li')).toEqual(['bar-centrale.itInscadenza03/12/26'])
    expect(document.querySelector('li .text-warn')?.textContent).toBe('In scadenza')
    w.unmount()
  })

  it('renewals say none are due in 30 days, then list the later ones', async () => {
    await useNuxtApp().$i18n.setLocale('en')
    const w = await mount(Renewals, { summary: { ...summary, renewals: [summary.renewals[1]!] } })
    expect(document.body.textContent).toContain('No renewals in the next 30 days')
    expect(rowsOf('li')).toEqual(['VPSHostinger10/12/2027'])
    w.unmount()
    const empty = await mount(Renewals, { summary: { ...summary, renewals: [] } })
    expect(document.body.textContent).toContain('No renewals in the next 30 days')
    expect(document.querySelectorAll('li')).toHaveLength(0)
    empty.unmount()
  })
})
