// TODO(integration): move into ./personal-types once Task 1 lands.
export const BILL_KINDS = ['bill', 'subscription', 'installment', 'income'] as const
export type BillKind = typeof BILL_KINDS[number]
export type Bill = {
  id: string, name: string, kind: BillKind, amountCents: number, amountMode: 'fixed' | 'average', dueDay: number,
  accountId: string, categoryId: string | null, startOn: string, endMode: 'never' | 'date' | 'count',
  endOn: string | null, endCount: number | null, matchKey: string, status: 'proposed' | 'active' | 'dismissed'
}
export type BillProposal = Omit<Bill, 'id' | 'status' | 'categoryId' | 'endOn' | 'endCount'> & { txnIds: string[] }
export type BillMonthStatus = 'paid' | 'due' | 'overdue'
