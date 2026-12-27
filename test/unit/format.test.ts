import { describe, expect, it } from 'vitest'
import { formatDate, formatMoney, formatMonth, parseMoney } from '../../shared/format'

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

describe('formatMonth', () => {
  it('formats long and short per locale, on the calendar month', () => {
    expect(formatMonth('2026-12', 'it')).toBe('dicembre 2026')
    expect(formatMonth('2026-12', 'en')).toBe('December 2026')
    expect(formatMonth('2027-01', 'it', 'short')).toBe('gen')
    expect(formatMonth('2027-01', 'en', 'short')).toBe('Jan')
  })
  it('throws on invalid input', () => {
    expect(() => formatMonth('2026-13', 'it')).toThrow()
    expect(() => formatMonth('2026-12-01', 'it')).toThrow()
  })
})

describe('parseMoney', () => {
  it.each([
    ['1.234,56', 123456],
    ['1,234.56', 123456],
    ['1234,5', 123450],
    ['1234.56', 123456],
    ['1234', 123400],
    ['12', 1200],
    ['0', 0],
    ['0,5', 50],
    ['1.234', 123400],
    ['1,234', 123400],
    ['1.234.567,8', 123456780],
    ['€ 12', 1200],
    ['12 €', 1200],
    ['  12,30  ', 1230],
    ['\u20ac1,234.56', 123456],
    ['1.234,56\u00a0€', 123456]
  ])('%j → %i', (input, cents) => expect(parseMoney(input)).toBe(cents))

  it.each(['', '  ', '€', '0,001', '1,2345', '-5', '+5', 'abc', '12a', '1.234.56', '1,23,45', '12,', ',5', '1..2', '€ 12 €', '12.345678', '9'.repeat(20)])('%j → null', input =>
    expect(parseMoney(input)).toBeNull())

  it('reads back what formatMoney writes', () => {
    for (const cents of [0, 5, 123456, 100_000_000]) for (const l of ['it', 'en'] as const) expect(parseMoney(formatMoney(cents, l))).toBe(cents)
  })
})
