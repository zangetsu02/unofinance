export type AppLocale = 'it' | 'en'

const tags: Record<AppLocale, string> = { it: 'it-IT', en: 'en-IE' }

/** Amounts are integer cents in EUR. */
export const formatMoney = (cents: number, locale: AppLocale) =>
  new Intl.NumberFormat(locale === 'it' ? 'it-IT' : 'en-US', { style: 'currency', currency: 'EUR', useGrouping: 'always' }).format(cents / 100)

export function formatDate(iso: string, locale: AppLocale, style: 'short' | 'long' = 'short') {
  return new Intl.DateTimeFormat(tags[locale], { dateStyle: style === 'long' ? 'long' : 'short', timeZone: 'UTC' }).format(new Date(iso))
}
