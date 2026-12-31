export type Project = { id: string, name: string, createdAt: string }
export type ContextId = 'personal' | `project:${string}`

export const RESOURCE_KINDS = ['vps', 'domain', 'storage', 'other'] as const
export type ResourceKind = typeof RESOURCE_KINDS[number]
export type Client = { id: string, projectId: string, name: string, offer: string, oneOffCents: number | null, oneOffOn: string | null, feeCents: number | null, feeStartOn: string | null, feeEndOn: string | null }
export type ResourcePayment = { id: string, resourceId: string, amountCents: number, paidOn: string, months: number }
export type Resource = { id: string, projectId: string, kind: ResourceKind, name: string, provider: string, deactivatedOn: string | null, payments: ResourcePayment[] }
export type RenewalStatus = 'ok' | 'soon' | 'overdue'
export type Renewal = { resourceId: string, name: string, kind: ResourceKind, dueOn: string, status: RenewalStatus }
export type MonthFigures = { month: string, revenueCents: number, costCents: number, marginCents: number }
export type ClientYear = { clientId: string, name: string, oneOffCents: number, feesCents: number, activeMonths: number, totalCents: number }
export type YearReport = { year: number, clients: ClientYear[], revenueCents: number, costCents: number, marginCents: number }
export type ProjectSummary = { today: string, month: MonthFigures, year: YearReport, renewals: Renewal[] }
