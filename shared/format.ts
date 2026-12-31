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

/** A `YYYY-MM` month: long "dicembre 2026" / "December 2026", short "dic" / "Dec". */
export function formatMonth(month: string, locale: AppLocale, style: 'short' | 'long' = 'long') {
  const d = new Date(`${month}-01T00:00:00Z`)
  if (!/^\d{4}-\d{2}$/.test(month) || Number.isNaN(d.getTime())) throw new Error(`formatMonth got an invalid month: ${month}`)
  return new Intl.DateTimeFormat(tags[locale], { month: style, ...(style === 'long' && { year: 'numeric' }), timeZone: 'UTC' }).format(d)
}

/**
 * Reads a typed euro amount as integer cents, or null when it isn't one.
 * Accepts `1234`, `1234,5`, `1.234,56`, `1,234.56`, `€ 12`, `12 €` and what `formatMoney` writes in either locale.
 * A final `,` or `.` followed by 1–2 digits is the decimal separator; any other `,`/`.` must group thousands.
 * Rejects empty input, signs, letters and 3+ decimals (`0,001` is null, not 1 €).
 */
export function parseMoney(input: string): number | null {
  // \s covers the no-break spaces Intl puts around the symbol.
  const s = input.trim().replace(/^€\s*|\s*€$/, '')
  const m = /^(\d[\d.,]*?)(?:([.,])(\d{1,2}))?$/.exec(s)
  if (!m) return null
  const [, int, dec, frac = ''] = m
  // Grouping is one separator, different from the decimal one, in groups of three after a non-zero lead.
  const sep = /[.,]/.exec(int!)?.[0]
  if (sep && (sep === dec || !new RegExp(`^[1-9]\\d{0,2}(\\${sep}\\d{3})+$`).test(int!))) return null
  const cents = Number(int!.replace(/[.,]/g, '')) * 100 + Number(frac.padEnd(2, '0'))
  return Number.isSafeInteger(cents) ? cents : null
}
