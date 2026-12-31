import { describe, expect, it } from 'vitest'
import { clientInput, paymentInput, projectNameInput, resourceInput, today } from '../../server/utils/project-input'

const ok = (s: { safeParse: (v: unknown) => { success: boolean } }, v: unknown) => expect(s.safeParse(v).success).toBe(true)
const ko = (s: { safeParse: (v: unknown) => { success: boolean } }, v: unknown) => expect(s.safeParse(v).success).toBe(false)

describe('project input', () => {
  it('validates the project name', () => {
    ok(projectNameInput, { name: ' Acme ' })
    ko(projectNameInput, { name: '  ' })
    ok(projectNameInput, { name: 'x'.repeat(60) })
    ko(projectNameInput, { name: 'x'.repeat(61) })
  })

  it('validates clients', () => {
    ok(clientInput, { name: 'A' })
    ok(clientInput, { name: 'A', oneOffCents: 100, oneOffOn: '2026-01-31', feeCents: 500, feeStartOn: '2026-02-01', feeEndOn: '2026-02-01' })
    ko(clientInput, { name: '' })
    ko(clientInput, { name: 'A', feeCents: 500 })
    ko(clientInput, { name: 'A', feeStartOn: '2026-02-01' })
    ko(clientInput, { name: 'A', oneOffCents: 100 })
    ko(clientInput, { name: 'A', feeEndOn: '2026-02-01' })
    ko(clientInput, { name: 'A', feeCents: 500, feeStartOn: '2026-02-01', feeEndOn: '2026-01-31' })
    ok(clientInput, { name: 'x'.repeat(80) })
    ko(clientInput, { name: 'x'.repeat(81) })
    ko(clientInput, { name: 'A', offer: 'x'.repeat(501) })
    ko(clientInput, { name: 'A', oneOffCents: 12.5, oneOffOn: '2026-01-01' })
    ko(clientInput, { name: 'A', oneOffCents: 100_000_001, oneOffOn: '2026-01-01' })
    ko(clientInput, { name: 'A', oneOffCents: 1, oneOffOn: '2026-02-30' })
  })

  it('validates resources', () => {
    ok(resourceInput, { kind: 'vps', name: 'VPS', deactivatedOn: '2026-03-01' })
    ok(resourceInput, { kind: 'domain', name: 'x'.repeat(80) })
    ko(resourceInput, { kind: 'vps', name: 'x'.repeat(81) })
    ko(resourceInput, { kind: 'server', name: 'VPS' })
    ko(resourceInput, { kind: 'vps', name: 'VPS', provider: 'x'.repeat(501) })
  })

  it('validates payments', () => {
    ok(paymentInput, { amountCents: 0, paidOn: '2026-01-01', months: 1 })
    ok(paymentInput, { amountCents: 100, paidOn: '2026-01-01', months: 120 })
    ko(paymentInput, { amountCents: 100, paidOn: '2026-01-01', months: 0 })
    ko(paymentInput, { amountCents: 100, paidOn: '2026-01-01', months: 121 })
    ko(paymentInput, { amountCents: 12.5, paidOn: '2026-01-01', months: 1 })
    ko(paymentInput, { amountCents: -1, paidOn: '2026-01-01', months: 1 })
    ko(paymentInput, { amountCents: 1, paidOn: '2026-02-30', months: 1 })
  })

  it('today is a local YYYY-MM-DD', () => {
    expect(today()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})
