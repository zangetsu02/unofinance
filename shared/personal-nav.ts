/** Pages of the personal context after its dashboard, in sidebar and palette order. */
export const PERSONAL_PAGES = [
  { to: '/personal/transactions', labelKey: 'personalNav.transactions' },
  { to: '/personal/accounts', labelKey: 'personalNav.accounts' },
  { to: '/personal/import', labelKey: 'personalNav.import' },
  { to: '/personal/categories', labelKey: 'personalNav.categories' },
  { to: '/personal/transfers', labelKey: 'personalNav.transfers' },
  { to: '/personal/bills', labelKey: 'personalNav.bills' },
  { to: '/personal/reports', labelKey: 'personalNav.reports' }
] as const
