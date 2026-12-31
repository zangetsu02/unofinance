import type { CategoryStyle } from './category-style'
export const ACCOUNT_KINDS = ['checking', 'card', 'cash', 'deposit'] as const
export type AccountKind = typeof ACCOUNT_KINDS[number]
export type Account = { id: string, name: string, kind: AccountKind, openingCents: number, balanceCents: number, allocatedCents: number, availableCents: number, overAllocated: boolean }

export type TransferKind = 'transfer' | 'card_payment'
export type Txn = {
  id: string, accountId: string, bookedOn: string, amountCents: number, description: string, note: string,
  categoryId: string | null, categorySource: 'manual' | 'rule' | null, origin: 'csv' | 'manual' | 'sync',
  importId: string | null, billId: string | null,
  transfer: { id: string, kind: TransferKind, status: 'pending' | 'confirmed' } | null, createdAt: string
}
export type Category = { id: string, parentId: string | null, name: string, kind: 'expense' | 'income' } & CategoryStyle
export type Rule = { id: string, pattern: string, direction: 'out' | 'in', categoryId: string, createdAt: string }

export const DATE_FORMATS = ['DD/MM/YYYY', 'DD-MM-YYYY', 'DD.MM.YYYY', 'YYYY-MM-DD', 'MM/DD/YYYY', 'DD/MM/YY'] as const
export type DateFormat = typeof DATE_FORMATS[number]
/** Server refusals of a jar move; the dialog maps them to translated messages. */
export const JAR_REFUSALS = { exceedsAvailable: 'Jar exceeds available balance', balanceTooLow: 'Jar balance too low' } as const
/** Column indexes are 0-based. */
export type ImportTemplateOptions = {
  delimiter: ',' | ';', skipRows: number, hasHeader: boolean, numberFormat: 'comma' | 'dot', dateFormat: DateFormat,
  sign: 'signed' | 'inverted', mode?: 'movements' | 'paypal',
  columns: { date: number, description: number, note?: number } & ({ amount: number } | { inflow: number, outflow: number })
}
export type ImportTemplate = { id: string, name: string, options: ImportTemplateOptions }
/** `line` is the 1-based line of the file where the row starts. */
export type ParsedRow = { line: number, bookedOn: string, amountCents: number, description: string, note: string, fingerprint: string }
export type RowError = { line: number, reason: 'date' | 'amount' | 'columns' | 'zero' }
export type TransferProposal = { outId: string, inId: string, kind: TransferKind }

export type CategorySpending = { categoryId: string | null, name: string, spendingCents: number, previousCents: number, avg3Cents: number, children: CategorySpending[] }
export type MonthReport = { month: string, incomeCents: number, spendingCents: number, categories: CategorySpending[] }
export type TrendPoint = { month: string, incomeCents: number, spendingCents: number }
export const BILL_KINDS = ['bill', 'subscription', 'installment', 'income'] as const
export type BillKind = typeof BILL_KINDS[number]
export type Bill = {
  id: string, name: string, kind: BillKind, amountCents: number, amountMode: 'fixed' | 'average', dueDay: number,
  accountId: string, categoryId: string | null, startOn: string, endMode: 'never' | 'date' | 'count',
  endOn: string | null, endCount: number | null, matchKey: string, status: 'proposed' | 'active' | 'dismissed'
}
export type BillProposal = Omit<Bill, 'id' | 'status' | 'categoryId' | 'endOn' | 'endCount'> & { txnIds: string[] }
export type BillMonthStatus = 'paid' | 'due' | 'overdue'
export type Transfer = { id: string, kind: TransferKind, status: 'pending' | 'confirmed' | 'rejected', out: Txn, in: Txn, generated: boolean }

export type Jar = { id: string, accountId: string, name: string, targetCents: number | null, targetOn: string | null, balanceCents: number }
