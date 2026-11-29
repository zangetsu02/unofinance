import { describe, expect, it } from 'vitest'
import { addMonths, feeActiveIn, monthFigures, paymentQuotaIn, renewals, resourceCostIn, yearReport } from '../../shared/project-math'
import type { Client, Resource, ResourcePayment } from '../../shared/types'

const client = (o: Partial<Client> = {}): Client => ({
  id: 'c1', projectId: 'p', name: 'Acme', offer: '', oneOffCents: null, oneOffOn: null,
  feeCents: null, feeStartOn: null, feeEndOn: null, ...o
})
const pay = (amountCents: number, paidOn: string, months: number): ResourcePayment =>
  ({ id: 'x', resourceId: 'r1', amountCents, paidOn, months })
const resource = (o: Partial<Resource> = {}, payments: ResourcePayment[] = []): Resource => ({
  id: 'r1', projectId: 'p', kind: 'vps', name: 'VPS', provider: '', deactivatedOn: null, payments, ...o
})

function boundaryCases() {
  expect(addMonths('2026-01-31', 1)).toBe('2026-02-28')
  expect(addMonths('2024-01-31', 1)).toBe('2024-02-29')
  expect(addMonths('2026-03-15', 24)).toBe('2028-03-15')
  expect(addMonths('2026-11-30', 3)).toBe('2027-02-28')
  const p = pay(24000, '2026-03-15', 24)
  expect(['2026-03', '2028-02', '2026-02', '2028-03'].map(m => paymentQuotaIn(p, m))).toEqual([1000, 1000, 0, 0])
  const f = client({ feeCents: 100, feeStartOn: '2026-01-31', feeEndOn: '2026-05-01' })
  expect(['2026-01', '2026-05', '2026-06'].map(m => feeActiveIn(f, m))).toEqual([true, true, false])
}

describe('project math', () => {
  it('handles month and date boundaries', boundaryCases)

  it('splits uneven payments so quotas sum to the amount', () => {
    const p = pay(1000, '2026-01-31', 12)
    const q = Array.from({ length: 12 }, (_, i) => paymentQuotaIn(p, `2026-${String(i + 1).padStart(2, '0')}`))
    expect(q).toEqual([84, 84, 84, 84, ...Array(8).fill(83)])
    expect(q.reduce((a, b) => a + b)).toBe(1000)
  })

  it('never activates a fee without amount', () => {
    expect(feeActiveIn(client({ feeStartOn: '2026-01-01' }), '2026-01')).toBe(false)
  })

  it('stops counting a deactivated resource after its month', () => {
    const r = resource({ deactivatedOn: '2026-06-10' }, [pay(24000, '2026-03-15', 24)])
    expect([resourceCostIn(r, '2026-06'), resourceCostIn(r, '2026-07')]).toEqual([1000, 0])
  })

  it('computes month figures', () => {
    const clients = [
      client({ id: 'a', feeCents: 5000, feeStartOn: '2026-01-01' }),
      client({ id: 'b', feeCents: 3000, feeStartOn: '2026-01-01', feeEndOn: '2026-10-31' })
    ]
    expect(monthFigures(clients, [resource({}, [pay(24000, '2026-03-15', 24)])], '2026-11'))
      .toEqual({ month: '2026-11', revenueCents: 5000, costCents: 1000, marginCents: 4000 })
  })

  it('keeps one-offs out of month revenue but in the year report', () => {
    const c = [client({ oneOffCents: 50000, oneOffOn: '2026-02-10' })]
    expect(monthFigures(c, [], '2026-02').revenueCents).toBe(0)
    expect(yearReport(c, [], 2026).revenueCents).toBe(50000)
  })

  it('computes the year report', () => {
    const clients = [
      client({ oneOffCents: 50000, oneOffOn: '2026-02-10', feeCents: 3000, feeStartOn: '2026-04-20' }),
      client({ id: 'old', oneOffCents: 9999, oneOffOn: '2025-12-31' })
    ]
    const r = yearReport(clients, [resource({}, [pay(24000, '2026-03-15', 24)])], 2026)
    expect(r.clients[0]).toMatchObject({ oneOffCents: 50000, activeMonths: 9, feesCents: 27000, totalCents: 77000 })
    expect(r.clients[1]!.oneOffCents).toBe(0)
    expect(r.costCents).toBe(10000)
    expect(r.marginCents).toBe(77000 - 10000)
  })

  it('lists renewals sorted, skipping deactivated and unpaid, using the latest end', () => {
    const list = renewals([
      resource({ id: 'ok', name: 'ok' }, [pay(1, '2026-03-01', 12)]),
      resource({ id: 'soon', name: 'soon' }, [pay(1, '2025-12-20', 12)]),
      resource({ id: 'late', name: 'late' }, [pay(1, '2025-11-01', 12)]),
      resource({ id: 'multi', name: 'multi' }, [pay(1, '2026-12-01', 1), pay(1, '2025-01-01', 12)]),
      resource({ id: 'off', deactivatedOn: '2026-01-01' }, [pay(1, '2026-03-01', 12)]),
      resource({ id: 'none' })
    ], '2026-11-29')
    expect(list.map(r => [r.resourceId, r.dueOn, r.status])).toEqual([
      ['late', '2026-11-01', 'overdue'],
      ['soon', '2026-12-20', 'soon'],
      ['multi', '2027-01-01', 'ok'],
      ['ok', '2027-03-01', 'ok']
    ])
  })
})

describe('project math in America/Los_Angeles', () => {
  it('is not shifted by the time zone', () => {
    const tz = process.env.TZ
    process.env.TZ = 'America/Los_Angeles'
    try {
      expect(new Date(2026, 2, 1).getTimezoneOffset()).toBe(480)
      boundaryCases()
      expect(renewals([resource({}, [pay(1, '2026-03-01', 9)])], '2026-11-29')[0]!.status).toBe('soon')
    } finally {
      if (tz === undefined) delete process.env.TZ
      else process.env.TZ = tz
    }
  })
})
