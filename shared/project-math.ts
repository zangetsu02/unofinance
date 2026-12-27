import type { Client, ClientYear, MonthFigures, Renewal, Resource, ResourcePayment, ProjectSummary, YearReport } from './types'

// All dates are 'YYYY-MM-DD' and months 'YYYY-MM'; only integer and UTC arithmetic, never local-time Dates.
const pad = (n: number) => String(n).padStart(2, '0')
const monthIndex = (month: string) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1
const monthAt = (index: number) => `${Math.floor(index / 12)}-${pad(index % 12 + 1)}`

/** A `YYYY-MM` month string. */
export const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/
export const monthOf = (date: string) => date.slice(0, 7)

// Same day n months later, clamped to the month end (2026-01-31 + 1 -> 2026-02-28).
export function addMonths(date: string, n: number): string {
  const index = monthIndex(date) + n
  const daysInMonth = new Date(Date.UTC(Math.floor(index / 12), index % 12 + 1, 0)).getUTCDate()
  return `${monthAt(index)}-${pad(Math.min(Number(date.slice(8, 10)), daysInMonth))}`
}

const DAY_MS = 86_400_000
const addDays = (date: string, n: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10)

/** Whole days from `a` to `b` (negative when `b` is earlier), in UTC so a timezone never shifts it. */
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY_MS)

export function feeActiveIn(c: Client, month: string): boolean {
  return c.feeCents !== null && c.feeStartOn !== null
    && monthOf(c.feeStartOn) <= month && (c.feeEndOn === null || monthOf(c.feeEndOn) >= month)
}

// Amount split over the covered months; the first (amount % months) months get one extra cent.
export function paymentQuotaIn(p: ResourcePayment, month: string): number {
  const i = monthIndex(month) - monthIndex(p.paidOn)
  if (i < 0 || i >= p.months) return 0
  return Math.floor(p.amountCents / p.months) + (i < p.amountCents % p.months ? 1 : 0)
}

export function resourceCostIn(r: Resource, month: string): number {
  if (r.deactivatedOn !== null && r.deactivatedOn < `${month}-01`) return 0
  return r.payments.reduce((sum, p) => sum + paymentQuotaIn(p, month), 0)
}

const sum = <T>(items: T[], f: (x: T) => number) => items.reduce((s, x) => s + f(x), 0)

export function monthFigures(clients: Client[], resources: Resource[], month: string): MonthFigures {
  // One-offs are not monthly revenue; they only count in the year report.
  const revenueCents = sum(clients, c => (feeActiveIn(c, month) ? c.feeCents! : 0))
  const costCents = sum(resources, r => resourceCostIn(r, month))
  return { month, revenueCents, costCents, marginCents: revenueCents - costCents }
}

export function yearReport(clients: Client[], resources: Resource[], year: number): YearReport {
  const months = Array.from({ length: 12 }, (_, i) => `${year}-${pad(i + 1)}`)
  const rows: ClientYear[] = clients.map((c) => {
    const oneOffCents = c.oneOffCents !== null && c.oneOffOn?.startsWith(`${year}-`) ? c.oneOffCents : 0
    const activeMonths = months.filter(m => feeActiveIn(c, m)).length
    const feesCents = activeMonths * (c.feeCents ?? 0)
    return { clientId: c.id, name: c.name, oneOffCents, feesCents, activeMonths, totalCents: oneOffCents + feesCents }
  })
  const revenueCents = sum(rows, r => r.totalCents)
  const costCents = sum(months, m => sum(resources, r => resourceCostIn(r, m)))
  return { year, clients: rows, revenueCents, costCents, marginCents: revenueCents - costCents }
}

/** Still running on `today`: not deactivated, or deactivated later. Renewals and the resources widget use the same rule. */
export const isActive = (r: Pick<Resource, 'deactivatedOn'>, today: string) => r.deactivatedOn === null || r.deactivatedOn > today

export function renewals(resources: Resource[], today: string, thresholdDays = 30): Renewal[] {
  const limit = addDays(today, thresholdDays)
  return resources
    .filter(r => r.payments.length > 0 && isActive(r, today))
    .map((r) => {
      const dueOn = r.payments.map(p => addMonths(p.paidOn, p.months)).reduce((a, b) => (a > b ? a : b))
      const status = dueOn < today ? 'overdue' : dueOn <= limit ? 'soon' : 'ok'
      return { resourceId: r.id, name: r.name, kind: r.kind, dueOn, status } satisfies Renewal
    })
    .sort((a, b) => a.dueOn.localeCompare(b.dueOn))
}

export function projectSummary(clients: Client[], resources: Resource[], today: string, year = Number(today.slice(0, 4))): ProjectSummary {
  return {
    today,
    month: monthFigures(clients, resources, monthOf(today)),
    year: yearReport(clients, resources, year),
    renewals: renewals(resources, today)
  }
}
