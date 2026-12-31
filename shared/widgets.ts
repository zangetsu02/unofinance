export type WidgetKind = 'personal' | 'project'
export type WidgetLayout = { id: string, visible: boolean }[]

// `wide` widgets take the whole row of the two-column dashboard grid.
export const WIDGETS: Record<WidgetKind, { id: string, labelKey: string, wide?: true }[]> = {
  personal: [
    { id: 'month-in-out', labelKey: 'widgets.month-in-out', wide: true },
    { id: 'spending-by-category', labelKey: 'widgets.spending-by-category' },
    { id: 'upcoming-bills', labelKey: 'widgets.upcoming-bills' },
    { id: 'trend-6m', labelKey: 'widgets.trend-6m', wide: true },
    { id: 'account-balances', labelKey: 'widgets.account-balances' },
    { id: 'savings-jars', labelKey: 'widgets.savings-jars' }
  ],
  project: [
    { id: 'project-kpis', labelKey: 'widgets.project-kpis', wide: true },
    { id: 'clients-table', labelKey: 'widgets.clients-table' },
    { id: 'resources', labelKey: 'widgets.resources' },
    { id: 'renewals', labelKey: 'widgets.renewals' }
  ]
}

/** Saved order wins; unknown and repeated ids are dropped; widgets added to the catalog later show up visible at the end. */
export function normalizeLayout(kind: WidgetKind, saved: WidgetLayout | null): WidgetLayout {
  const known = new Set(WIDGETS[kind].map(w => w.id))
  const seen = new Set<string>()
  const out: WidgetLayout = []
  for (const w of saved ?? []) {
    if (!known.has(w.id) || seen.has(w.id)) continue
    seen.add(w.id)
    out.push({ id: w.id, visible: w.visible })
  }
  for (const w of WIDGETS[kind]) if (!seen.has(w.id)) out.push({ id: w.id, visible: true })
  return out
}
