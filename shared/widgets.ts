export type WidgetKind = 'personal' | 'project'
export type WidgetLayout = { id: string, visible: boolean }[]

export const WIDGETS: Record<WidgetKind, { id: string, label: string }[]> = {
  personal: [
    { id: 'account-balances', label: 'Saldo per conto' },
    { id: 'savings-jars', label: 'Salvadanai' },
    { id: 'month-in-out', label: 'Entrate/uscite del mese' },
    { id: 'spending-by-category', label: 'Uscite per categoria' },
    { id: 'upcoming-bills', label: 'Bollette in arrivo' },
    { id: 'trend-6m', label: 'Trend 6 mesi' }
  ],
  project: [
    { id: 'project-kpis', label: 'Canoni, costi, margine' },
    { id: 'clients-table', label: 'Clienti' },
    { id: 'resources', label: 'Risorse' },
    { id: 'renewals', label: 'Scadenze' }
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
