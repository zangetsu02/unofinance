export type AppLocale = 'it' | 'en'

const tags: Record<AppLocale, string> = { it: 'it-IT', en: 'en-GB' }

/** Amounts are integer cents in EUR. */
export function formatMoney(cents: number, locale: AppLocale) {
  if (!Number.isInteger(cents)) throw new Error(`formatMoney expects integer cents, got ${cents}`)
  // `|| 0` turns -0 into 0.
  return new Intl.NumberFormat(tags[locale], { style: 'currency', currency: 'EUR', useGrouping: 'always' }).format((cents || 0) / 100)
}

/** Date-only strings ('2026-03-01') are calendar dates and never shift with the time zone; full timestamps show in local time. */
export function formatDate(iso: string, locale: AppLocale, style: 'short' | 'long' = 'short') {
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(iso)
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) throw new Error(`formatDate got an invalid date: ${iso}`)
  return new Intl.DateTimeFormat(tags[locale], { dateStyle: style === 'long' ? 'long' : 'short', ...(dateOnly && { timeZone: 'UTC' }) }).format(d)
}
