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
  })
})

describe('formatDate', () => {
  it('formats short and long per locale', () => {
    expect(formatDate('2026-03-05', 'it')).toBe('05/03/26')
    expect(formatDate('2026-03-05', 'en')).toBe('05/03/2026')
    expect(formatDate('2026-03-05', 'it', 'long')).toBe('5 marzo 2026')
    expect(formatDate('2026-03-05', 'en', 'long')).toBe('5 March 2026')
  })
})
