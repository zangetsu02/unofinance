import type { CategoryHue } from '#shared/theme'
import type { TrendPoint } from '#shared/personal-types'

/** Green and red are reserved for income and outflow; anything else is neutral. */
export type ChartTone = 'pos' | 'neg' | 'neutral'
/** `hue` colours a category's bar with its own colour instead of the tone. */
export type ChartBar = { label: string, valueCents: number, tone: ChartTone, hue?: CategoryHue | null }
export type ChartSeries = { label: string, tone: ChartTone, points: { month: string, cents: number }[] }

export const trendSeries = (points: TrendPoint[], labels: { income: string, spending: string }): ChartSeries[] => [
  { label: labels.income, tone: 'pos', points: points.map(p => ({ month: p.month, cents: p.incomeCents })) },
  { label: labels.spending, tone: 'neg', points: points.map(p => ({ month: p.month, cents: p.spendingCents })) }
]

/** The smallest 1/2/2.5/5 × 10ⁿ at or above `v`, so axis ticks land on round amounts. */
export function niceCeil(v: number) {
  if (v <= 0) return 0
  const p = 10 ** Math.floor(Math.log10(v))
  return [1, 2, 2.5, 5, 10].map(m => Math.round(m * p)).find(n => n >= v)!
}
