import { describe, expect, it } from 'vitest'
import { accountInput, bulkCategoryInput, categoryInput, categoryPatchInput, ruleInput, txnInput, txnPatchInput, txnQuery } from '../../server/utils/personal-input'

const ok = (s: { safeParse: (v: unknown) => { success: boolean } }, v: unknown) => expect(s.safeParse(v).success).toBe(true)
const ko = (s: { safeParse: (v: unknown) => { success: boolean } }, v: unknown) => expect(s.safeParse(v).success).toBe(false)
const id = '0190a5e0-0000-7000-8000-000000000001'

describe('personal input', () => {
  it('validates accounts', () => {
    ok(accountInput, { name: 'Conto', kind: 'checking', openingCents: -100_000_000 })
    expect(accountInput.parse({ name: ' C ', kind: 'cash' })).toEqual({ name: 'C', kind: 'cash', openingCents: 0 })
    ko(accountInput, { name: 'C', kind: 'wallet' })
    ko(accountInput, { name: '', kind: 'cash' })
    ko(accountInput, { name: 'x'.repeat(61), kind: 'cash' })
    ko(accountInput, { name: 'C', kind: 'cash', openingCents: 100_000_001 })
  })

  it('validates transactions', () => {
    const t = { accountId: id, bookedOn: '2026-02-28', amountCents: -1250, description: 'Caffè' }
    expect(txnInput.parse(t)).toEqual({ ...t, note: '' })
    ko(txnInput, { ...t, amountCents: 0 })
    ko(txnInput, { ...t, amountCents: 12.5 })
    ko(txnInput, { ...t, amountCents: -100_000_001 })
    ko(txnInput, { ...t, bookedOn: '2026-02-30' })
    ko(txnInput, { ...t, description: ' ' })
    ko(txnInput, { ...t, description: 'x'.repeat(501) })
    ko(txnInput, { ...t, note: 'x'.repeat(501) })
    ko(txnInput, { ...t, accountId: 'nope' })
    ok(txnPatchInput, { categoryId: null })
    ok(txnPatchInput, { categoryId: id, note: 'x' })
    ko(txnPatchInput, { amountCents: 0 })
    ko(txnPatchInput, { categoryId: 'nope' })
  })

  it('validates categories, rules and bulk updates', () => {
    ok(categoryInput, { name: 'Spesa', kind: 'expense', parentId: null })
    ok(categoryInput, { name: 'Spesa', kind: 'income', parentId: id })
    ko(categoryInput, { name: 'Spesa', kind: 'other' })
    ko(categoryInput, { name: 'x'.repeat(61), kind: 'expense' })
    expect(categoryInput.parse({ name: 'Spesa', kind: 'expense' })).toMatchObject({ color: 'slate', icon: 'tag' })
    ok(categoryInput, { name: 'Spesa', kind: 'expense', color: 'orange', icon: 'shopping-cart' })
    ko(categoryInput, { name: 'Spesa', kind: 'expense', color: 'red' })
    ko(categoryInput, { name: 'Spesa', kind: 'expense', icon: 'rocket' })
    // A patch without colour or icon keeps the stored ones.
    expect(categoryPatchInput.parse({ name: 'Spesa', kind: 'expense' })).not.toHaveProperty('color')
    ok(ruleInput, { pattern: 'ES', direction: 'out', categoryId: id })
    ko(ruleInput, { pattern: 'a', direction: 'out', categoryId: id })
    ko(ruleInput, { pattern: 'x'.repeat(101), direction: 'out', categoryId: id })
    ko(ruleInput, { pattern: 'ESSELUNGA', direction: 'both', categoryId: id })
    ok(bulkCategoryInput, { ids: [id], categoryId: null })
    ko(bulkCategoryInput, { ids: [], categoryId: null })
    ko(bulkCategoryInput, { ids: Array(501).fill(id), categoryId: id })
  })

  it('validates the transaction query', () => {
    ok(txnQuery, { month: '2026-12', accountId: id, uncategorized: '1', q: 'bar' })
    ok(txnQuery, {})
    ko(txnQuery, { month: '2026-13' })
    ko(txnQuery, { accountId: 'x' })
  })
})
