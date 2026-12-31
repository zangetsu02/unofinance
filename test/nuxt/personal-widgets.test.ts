import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, describe, expect, it } from 'vitest'
import type { Component } from 'vue'
import AccountBalances from '~/components/dashboard/widgets/AccountBalances.vue'
import SavingsJars from '~/components/dashboard/widgets/SavingsJars.vue'
import MonthInOut from '~/components/dashboard/widgets/MonthInOut.vue'
import SpendingByCategory from '~/components/dashboard/widgets/SpendingByCategory.vue'
import UpcomingBills from '~/components/dashboard/widgets/UpcomingBills.vue'
import Trend6m from '~/components/dashboard/widgets/Trend6m.vue'
import BarChart from '~/components/charts/BarChart.vue'
import { personalDataKey, type PersonalSummary } from '~/composables/usePersonalData'
import type { Bill, CategorySpending } from '#shared/personal-types'

const plain = (s: string | null | undefined) => (s ?? '').replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim()
// Cell or item texts joined by one space: adjacent elements' texts touch in textContent.
const cells = (el: Element | null | undefined) => [...(el?.children ?? [])].map(c => plain(c.textContent)).filter(Boolean).join(' ')
const bill = (id: string, name: string, amountCents: number, dueDay: number, kind: Bill['kind'] = 'bill'): Bill => ({
  id, name, kind, amountCents, amountMode: 'fixed', dueDay, accountId: 'a1', categoryId: null, startOn: '2026-01-01',
  endMode: 'never', endOn: null, endCount: null, matchKey: name.toUpperCase(), status: 'active'
})
const cat = (categoryId: string | null, name: string, spendingCents: number): CategorySpending =>
  ({ categoryId, name, spendingCents, previousCents: 0, avg3Cents: 0, children: [] })

const summary: PersonalSummary = {
  today: '2026-12-15',
  accounts: [
    { id: 'a1', name: 'Conto Fineco', kind: 'checking', openingCents: 0, balanceCents: 250000, allocatedCents: 30000, availableCents: 220000, overAllocated: false },
    { id: 'a2', name: 'Carta Visa', kind: 'card', openingCents: 0, balanceCents: -45050, allocatedCents: 0, availableCents: -45050, overAllocated: false }
  ],
  jars: [{ id: 'j1', accountId: 'a1', name: 'Vacanze', targetCents: 100000, targetOn: null, balanceCents: 30000 }],
  month: {
    month: '2026-12', incomeCents: 210000, spendingCents: 84000,
    categories: [cat('c1', 'Casa', 40000), cat('c2', 'Spesa', 20000), cat('c3', 'Ristoranti', 8000), cat(null, '', 6000), cat('c4', 'Trasporti', 4000), cat('c5', 'Svago', 3000), cat('c6', 'Salute', 2000), cat('c7', 'Regali', 1000)]
  },
  trend: ['07', '08', '09', '10', '11', '12'].map((m, i) => ({ month: `2026-${m}`, incomeCents: 200000, spendingCents: 70000 + i * 1000 })),
  bills: {
    overdue: [bill('b1', 'Enel', 7840, 10)],
    thisMonth: [{ bill: bill('b2', 'Netflix', 1299, 20, 'subscription'), status: 'due' }, { bill: bill('b3', 'Affitto', 80000, 1), status: 'paid' }],
    next: [],
    subscriptionsMonthlyCents: 1299,
    subscriptionsYearlyCents: 15588
  }
}

async function mount(widget: Component, data: Partial<PersonalSummary> = {}) {
  return mountSuspended(widget, { global: { provide: { [personalDataKey as symbol]: ref({ ...summary, ...data }) } }, attachTo: document.body })
}
const rowsOf = (sel: string) => [...document.querySelectorAll(sel)].map(r => (r.textContent ?? '').replace(/\s/g, ''))
const dd = (label: string) => [...document.querySelectorAll('dt')].find(d => d.textContent?.trim() === label)!.nextElementSibling!
const srCells = () => [...document.querySelectorAll('table.sr-only tbody tr')].map(cells)

afterEach(async () => {
  await useNuxtApp().$i18n.setLocale('it')
  document.body.innerHTML = ''
})

describe('personal widgets', () => {
  it('account balances list each account, red only when in debt, and the total, in it', async () => {
    const w = await mount(AccountBalances)
    expect(rowsOf('li')).toEqual(['ContoFinecoContocorrente2.500,00€', 'CartaVisaCarta-450,50€', 'Totale2.049,50€'])
    // Only debt is coloured: a positive balance is the normal case, not income.
    expect(document.querySelector('li:nth-child(2) .text-neg')).not.toBeNull()
    expect(document.querySelector('li:first-child .text-pos')).toBeNull()
    expect(document.querySelector('a[href="/personal/accounts"]')).not.toBeNull()
    w.unmount()
  })

  it('account balances format in en and say when there are none', async () => {
    await useNuxtApp().$i18n.setLocale('en')
    const w = await mount(AccountBalances)
    expect(rowsOf('li').at(-1)).toBe('Total€2,049.50')
    w.unmount()
    const empty = await mount(AccountBalances, { accounts: [] })
    expect(document.body.textContent).toContain('No accounts yet')
    empty.unmount()
  })

  it('jars show balance, target, account and progress', async () => {
    const w = await mount(SavingsJars)
    expect(cells(document.querySelector('li > div'))).toBe('Vacanze Conto Fineco 300,00 € di 1.000,00 €')
    expect(document.querySelector('[role="meter"]')?.getAttribute('aria-valuenow')).toBe('30000')
    w.unmount()
  })

  it('month in/out shows income, spending as an outflow and what was saved, in en', async () => {
    await useNuxtApp().$i18n.setLocale('en')
    const w = await mount(MonthInOut)
    expect(plain(dd('Income').textContent)).toBe('€2,100.00')
    expect(plain(dd('Spending').textContent)).toBe('-€840.00')
    expect(dd('Spending').querySelector('.text-neg')).not.toBeNull()
    expect(plain(dd('Saved').textContent)).toBe('€1,260.00')
    expect(document.body.textContent).toContain('December 2026')
    w.unmount()
  })

  it('spending by category draws the top 6 bars plus "other", with the same values in the screen-reader table', async () => {
    const w = await mount(SpendingByCategory)
    const bars = [...document.querySelectorAll('ul[aria-hidden] li')]
    expect(bars.map(cells)).toEqual([
      'Casa 400,00 €', 'Spesa 200,00 €', 'Ristoranti 80,00 €', 'Senza categoria 60,00 €', 'Trasporti 40,00 €', 'Svago 30,00 €', 'Altre categorie 30,00 €'
    ])
    expect(bars[0]!.querySelector('svg svg')?.getAttribute('width')).toBe('100%')
    expect(bars[1]!.querySelector('svg svg')?.getAttribute('width')).toBe('50%')
    expect(bars[0]!.querySelector('rect')?.getAttribute('class')).toContain('fill-neg')
    expect(bars[6]!.querySelector('rect')?.getAttribute('class')).toContain('fill-muted')
    expect(srCells()).toEqual(bars.map(cells))
    w.unmount()
  })

  it('bar chart draws no bar for a value at or below zero but still lists it', async () => {
    const w = await mountSuspended(BarChart, { props: { caption: 'x', bars: [{ label: 'A', valueCents: 1000, tone: 'neg' }, { label: 'Rimborsi', valueCents: -500, tone: 'neg' }] }, attachTo: document.body })
    const bars = [...document.querySelectorAll('ul[aria-hidden] li')]
    expect(bars[1]!.querySelector('svg svg')).toBeNull()
    expect(srCells()).toEqual(['A 10,00 €', 'Rimborsi -5,00 €'])
    w.unmount()
  })

  it('upcoming bills list overdue first in warn, then the ones still due, with the subscriptions total', async () => {
    const w = await mount(UpcomingBills)
    expect(rowsOf('li')).toEqual(['EnelScaduta10/12/26-78,40€', 'Netflix20/12/26-12,99€'])
    expect(document.querySelector('li .text-warn')?.textContent).toBe('Scaduta')
    expect(plain(document.body.textContent)).toContain('Abbonamenti: 12,99 € al mese · 155,88 € all’anno')
    w.unmount()
  })

  it('upcoming bills say when nothing is left to pay', async () => {
    await useNuxtApp().$i18n.setLocale('en')
    const w = await mount(UpcomingBills, { bills: { ...summary.bills, overdue: [], thisMonth: [summary.bills.thisMonth[1]!], subscriptionsMonthlyCents: 0, subscriptionsYearlyCents: 0 } })
    expect(document.body.textContent).toContain('Nothing left to pay this month')
    expect(document.querySelectorAll('li')).toHaveLength(0)
    w.unmount()
  })

  it('trend draws an income and a spending column for each of 6 months, and the table has every value', async () => {
    await useNuxtApp().$i18n.setLocale('en')
    const w = await mount(Trend6m)
    expect(document.querySelectorAll('rect.fill-pos')).toHaveLength(6)
    expect(document.querySelectorAll('rect.fill-neg')).toHaveLength(6)
    expect(srCells()).toHaveLength(6)
    expect(srCells()[5]).toBe('December 2026 €2,000.00 €750.00')
    expect(document.querySelector('svg title')?.textContent).toBe('July 2026 · Income €2,000.00 · Spending €700.00')
    w.unmount()
  })
})
