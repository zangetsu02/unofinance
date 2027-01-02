import { describe, expect, it } from 'vitest'
import { categoryLabels, chronoPositions, fingerprint, isReported, markDuplicates, matchPaypal, matchRule, openingForAvailable, showsCategory, txnTitle, merchantKey, monthReport, norm, proposeTransfers, topExpenses, trend } from '../../shared/ledger'
import type { Category, ParsedRow, Rule, Txn } from '../../shared/personal-types'

let seq = 0
const txn = (o: Partial<Txn> = {}): Txn => ({
  id: `t${++seq}`, accountId: 'chk', bookedOn: '2026-03-01', amountCents: -100, description: 'x', note: '',
  categoryId: null, categorySource: null, origin: 'csv', importId: null, billId: null, transfer: null,
  createdAt: `2026-03-01T00:00:${String(seq % 60).padStart(2, '0')}Z`, ...o
})
const row = (bookedOn: string, amountCents: number, description: string): ParsedRow =>
  ({ line: 1, bookedOn, amountCents, description, note: '', fingerprint: fingerprint(bookedOn, amountCents, description) })
const rule = (id: string, pattern: string, direction: Rule['direction'], createdAt = '2026-01-01T00:00:00Z'): Rule =>
  ({ id, pattern, direction, categoryId: `c-${id}`, createdAt })
const accounts = [{ id: 'chk', kind: 'checking' as const }, { id: 'sav', kind: 'deposit' as const }, { id: 'card', kind: 'card' as const }]
const categories: Category[] = [
  { id: 'food', parentId: null, name: 'Food', kind: 'expense' },
  { id: 'rest', parentId: 'food', name: 'Restaurants', kind: 'expense' },
  { id: 'salary', parentId: null, name: 'Salary', kind: 'income' }
]

describe('normalization', () => {
  it('normalizes descriptions and merchant keys', () => {
    expect(norm('  Caffè   Bar ')).toBe('CAFFE BAR')
    expect(merchantKey('PAGAMENTO POS 12/11 ESSELUNGA *1234')).toBe('PAGAMENTO POS ESSELUNGA')
    expect(fingerprint('2026-03-01', -120, ' caffè  bar')).toBe('2026-03-01|-120|CAFFE BAR')
  })
})

describe('markDuplicates', () => {
  const a = row('2026-03-01', -120, 'Caffè')
  const b = row('2026-03-02', -500, 'Bar')
  it('counts duplicates as a multiset', () => {
    expect(markDuplicates([a, a, b], [a.fingerprint])).toEqual([true, false, false])
    expect(markDuplicates([a, a, b], [])).toEqual([false, false, false])
    expect(markDuplicates([a, a, b], [a.fingerprint, a.fingerprint, b.fingerprint])).toEqual([true, true, true])
  })
})

describe('matchRule', () => {
  it('respects direction, prefers the longest pattern, then the newest', () => {
    const out = rule('out', 'esselunga', 'out')
    expect(matchRule({ amountCents: 500, description: 'ESSELUNGA' }, [out])).toBeNull()
    expect(matchRule({ amountCents: -500, description: 'Pos Esselunga Milano' }, [out])).toBe(out)
    const long = rule('long', 'esselunga milano', 'out')
    expect(matchRule({ amountCents: -500, description: 'Pos Esselunga Milano' }, [out, long])).toBe(long)
    const newer = rule('newer', 'ESSELUNGA', 'out', '2026-02-01T00:00:00Z')
    expect(matchRule({ amountCents: -500, description: 'esselunga' }, [out, newer])).toBe(newer)
    expect(matchRule({ amountCents: -500, description: 'esselunga' }, [newer, out])).toBe(newer)
  })

  it('falls back to the note when the description matches nothing', () => {
    const paga = rule('paga', 'paga in 3', 'out')
    const paypal = rule('paypal', 'paypal', 'out')
    expect(matchRule({ amountCents: -5864, description: 'Zalando', note: 'PAYPAL *PAGA IN 3 RATE MILAN' }, [paga])).toBe(paga)
    // A description match wins over a longer note match.
    expect(matchRule({ amountCents: -5864, description: 'Paypal', note: 'PAGA IN 3' }, [paga, paypal])).toBe(paypal)
    expect(matchRule({ amountCents: -5864, description: 'Zalando', note: null }, [paga])).toBeNull()
  })
})

describe('proposeTransfers', () => {
  const out = txn({ accountId: 'chk', bookedOn: '2026-03-01', amountCents: -10000 })
  const inn = txn({ accountId: 'sav', bookedOn: '2026-03-04', amountCents: 10000 })
  it('pairs equal opposite amounts on different accounts within the window', () => {
    expect(proposeTransfers([out, inn], accounts, [])).toEqual([{ outId: out.id, inId: inn.id, kind: 'transfer' }])
    expect(proposeTransfers([out, { ...inn, bookedOn: '2026-03-06' }], accounts, [])).toEqual([])
    expect(proposeTransfers([out, { ...inn, bookedOn: '2026-03-06' }], accounts, [], 30)).toHaveLength(1)
    expect(proposeTransfers([out, { ...inn, accountId: 'chk' }], accounts, [])).toEqual([])
    expect(proposeTransfers([out, { ...inn, accountId: 'card' }], accounts, [])[0]!.kind).toBe('card_payment')
    expect(proposeTransfers([out, inn], accounts, [[out.id, inn.id]])).toEqual([])
  })
  it('picks the nearest inflow and skips txns already in a transfer', () => {
    const near = txn({ accountId: 'sav', bookedOn: '2026-02-28', amountCents: 10000 })
    expect(proposeTransfers([out, inn, near], accounts, [])).toEqual([{ outId: out.id, inId: near.id, kind: 'transfer' }])
    const paired = { ...inn, transfer: { id: 'tr', kind: 'transfer' as const, status: 'pending' as const } }
    expect(proposeTransfers([out, paired], accounts, [])).toEqual([])
  })
  it('uses each inflow once', () => {
    const out2 = txn({ accountId: 'chk', bookedOn: '2026-03-02', amountCents: -10000 })
    expect(proposeTransfers([out2, out, inn], accounts, [])).toEqual([{ outId: out.id, inId: inn.id, kind: 'transfer' }])
  })
})

describe('reports', () => {
  const confirmed = { id: 'tr', kind: 'transfer' as const, status: 'confirmed' as const }
  const txns = [
    txn({ bookedOn: '2026-03-05', amountCents: -8000, categoryId: 'rest' }),
    txn({ bookedOn: '2026-03-06', amountCents: 4000, categoryId: 'rest' }),
    txn({ bookedOn: '2026-03-07', amountCents: -1500, categoryId: 'food' }),
    txn({ bookedOn: '2026-03-08', amountCents: 200000, categoryId: 'salary' }),
    txn({ bookedOn: '2026-03-09', amountCents: 2500 }),
    txn({ bookedOn: '2026-03-10', amountCents: -700 }),
    txn({ bookedOn: '2026-03-11', amountCents: -50000, transfer: confirmed }),
    txn({ bookedOn: '2026-03-12', amountCents: -30000, transfer: { ...confirmed, status: 'pending' } }),
    txn({ bookedOn: '2026-02-10', amountCents: -3000, categoryId: 'rest' }),
    txn({ bookedOn: '2026-01-10', amountCents: -600, categoryId: 'food' })
  ]

  it('excludes only confirmed transfers', () => {
    expect(txns.filter(t => !isReported(t))).toHaveLength(1)
  })

  it('builds the month report with refunds, roll-ups and averages', () => {
    const r = monthReport(txns, categories, '2026-03')
    expect(r.incomeCents).toBe(202500)
    expect(r.spendingCents).toBe(4000 + 1500 + 700 + 30000)
    const food = r.categories.find(c => c.categoryId === 'food')!
    expect(food).toMatchObject({ name: 'Food', spendingCents: 5500, previousCents: 3000, avg3Cents: 1200 })
    expect(food.children).toEqual([{ categoryId: 'rest', name: 'Restaurants', spendingCents: 4000, previousCents: 3000, avg3Cents: 1000, children: [] }])
    expect(r.categories.find(c => c.categoryId === null)!.spendingCents).toBe(30700)
    expect(r.categories.some(c => c.categoryId === 'salary')).toBe(false)
  })

  it('returns a 6 month trend ending with the month, optionally for one category', () => {
    const points = trend(txns, categories, '2026-03')
    expect(points.map(p => p.month)).toEqual(['2025-10', '2025-11', '2025-12', '2026-01', '2026-02', '2026-03'])
    expect(points.at(-1)).toEqual({ month: '2026-03', incomeCents: 202500, spendingCents: 36200 })
    expect(trend(txns, categories, '2026-03', 'food').slice(-3).map(p => p.spendingCents)).toEqual([600, 3000, 5500])
  })

  it('lists the largest outflows of the period', () => {
    expect(topExpenses(txns, '2026-03-01', '2026-03-31', 3).map(t => t.amountCents)).toEqual([-30000, -8000, -1500])
  })
})

describe('categoryLabels', () => {
  it('names a child after its parent and leaves top-level names alone', () => {
    const labels = categoryLabels([
      { id: 'casa', parentId: null, name: 'Casa', kind: 'expense' },
      { id: 'bollette', parentId: 'casa', name: 'Bollette', kind: 'expense' }
    ])
    expect([...labels]).toEqual([['casa', 'Casa'], ['bollette', 'Casa › Bollette']])
  })
})

describe('matchPaypal', () => {
  const at = (line: number, bookedOn: string, amountCents: number, description: string) => ({ ...row(bookedOn, amountCents, description), line })
  it('names the bank PayPal movement of the same amount, skipping top-ups and PayPal itself', () => {
    const hostinger = txn({ bookedOn: '2026-12-29', amountCents: -1951, description: 'Paypal Europe S.a.r.l. et cie S.c.a' })
    const other = txn({ bookedOn: '2026-12-25', amountCents: -1951, description: 'Hostinger diretto' })
    const r = matchPaypal([
      at(2, '2026-12-25', -1951, 'Hostinger International Limited'),
      at(3, '2026-12-25', 1951, ''),
      at(4, '2026-12-22', -9617, 'PayPal (Europe) S.à r.l. et Cie, SCA'),
      at(5, '2026-12-23', -17591, 'Zalando SE')
    ], [other, hostinger])
    expect(r.matched.map(m => [m.row.line, m.txn.id])).toEqual([[2, hostinger.id]])
    expect(r.unmatched.map(u => u.line)).toEqual([5])
  })

  it('pairs repeated equal payments one to one, closest date first, and not beyond maxDays', () => {
    const [a, b, late] = [txn({ bookedOn: '2026-12-27', amountCents: -5000, description: 'PAYPAL' }), txn({ bookedOn: '2026-12-28', amountCents: -5000, description: 'PAYPAL' }), txn({ bookedOn: '2027-01-05', amountCents: -5000, description: 'PAYPAL' })]
    const r = matchPaypal([at(2, '2026-12-26', -5000, '888 Italia'), at(3, '2026-12-27', -5000, '888 Italia'), at(4, '2026-12-27', -5000, '888 Italia')], [late, b, a])
    expect(r.matched.map(m => [m.row.line, m.txn.id])).toEqual([[2, a.id], [3, b.id]])
    expect(r.unmatched.map(u => u.line)).toEqual([4])
  })
})

describe('openingForAvailable', () => {
  it('moves the opening balance by the gap between the bank and the app', () => {
    // December imported over a zero opening: the app says 631,28 available, the bank 779,85.
    expect(openingForAvailable({ openingCents: 0, availableCents: 63128 }, 77985)).toBe(14857)
    // With 2.582,82 in jars, an opening set to "today + jars" shows 1.411,13 available; the bank figure fixes it.
    expect(openingForAvailable({ openingCents: 336267, availableCents: 141113 }, 77985)).toBe(273139)
    expect(openingForAvailable({ openingCents: 273139, availableCents: 77985 }, 77985)).toBe(273139)
  })
})

describe('movement display', () => {
  it('falls back to the note when the description is empty', () => {
    expect(txnTitle({ description: '  ', note: 'Bonifico da Mario' })).toBe('Bonifico da Mario')
    expect(txnTitle({ description: 'Esselunga', note: 'Pos' })).toBe('Esselunga')
  })

  it('shows a category on transfer rows only when a pending one already has it', () => {
    expect(showsCategory({ categoryId: null, transfer: null })).toBe(true)
    expect(showsCategory({ categoryId: null, transfer: { status: 'pending' } })).toBe(false)
    expect(showsCategory({ categoryId: 'c', transfer: { status: 'pending' } })).toBe(true)
    expect(showsCategory({ categoryId: 'c', transfer: { status: 'confirmed' } })).toBe(false)
  })
})

describe('chronoPositions', () => {
  const rows = (...dates: string[]) => dates.map(bookedOn => ({ bookedOn }))
  it('ranks a newest-first file from the bottom', () => {
    expect(chronoPositions(rows('2026-03-02', '2026-03-01', '2026-03-01'))).toEqual([2, 1, 0])
  })
  it('keeps an oldest-first file in order', () => {
    expect(chronoPositions(rows('2026-03-01', '2026-03-01', '2026-03-02'))).toEqual([0, 1, 2])
  })
  it('keeps file order when every row shares a date', () => {
    expect(chronoPositions(rows('2026-03-01', '2026-03-01'))).toEqual([0, 1])
  })
})
