import { describe, expect, it } from 'vitest'
import { formatDate, formatMoney } from '../../shared/format'

const plain = (s: string) => s.replace(new RegExp('[\\u00a0\\u202f]', 'g'), ' ')

describe('formatMoney', () => {
  it('formats euros per locale', () => {
    expect(plain(formatMoney(123456, 'it'))).toBe('1.234,56 €')
    expect(plain(formatMoney(123456, 'en'))).toBe('€1,234.56')
  })
  it('handles zero and negatives', () => {
    expect(plain(formatMoney(0, 'it'))).toBe('0,00 €')
    expect(plain(formatMoney(0, 'en'))).toBe('€0.00')
    expect(plain(formatMoney(-5050, 'it'))).toBe('-50,50 €')
    expect(plain(formatMoney(-5050, 'en'))).toBe('-€50.50')
    expect(plain(formatMoney(-0, 'en'))).toBe('€0.00')
  })
  it('rejects fractional cents', () => {
    expect(() => formatMoney(10.5, 'it')).toThrow(/integer cents/)
  })
})

describe('formatDate', () => {
  it('keeps date-only strings on their calendar day in any time zone', () => {
    const tz = process.env.TZ
    process.env.TZ = 'America/Los_Angeles'
    try {
      expect(new Date(2026, 2, 1).getTimezoneOffset()).toBe(480)
      expect(formatDate('2026-03-01', 'en', 'long')).toBe('1 March 2026')
      expect(formatDate('2026-03-01', 'it')).toBe('01/03/26')
    } finally {
      if (tz === undefined) delete process.env.TZ
      else process.env.TZ = tz
    }
  })
  it('throws on invalid input', () => {
    expect(() => formatDate('nope', 'it')).toThrow(/invalid date/)
  })
  it('formats short and long per locale', () => {
    expect(formatDate('2026-03-05', 'it')).toBe('05/03/26')
    expect(formatDate('2026-03-05', 'en')).toBe('05/03/2026')
    expect(formatDate('2026-03-05', 'it', 'long')).toBe('5 marzo 2026')
    expect(formatDate('2026-03-05', 'en', 'long')).toBe('5 March 2026')
  })
})
