/** Pages of the personal context after its dashboard, in sidebar and palette order: daily pages, then the ones that set things up. */
export const PERSONAL_PAGES = [
  { to: '/personal/transactions', labelKey: 'personalNav.transactions', group: 'main' },
  { to: '/personal/accounts', labelKey: 'personalNav.accounts', group: 'main' },
  { to: '/personal/bills', labelKey: 'personalNav.bills', group: 'main' },
  { to: '/personal/reports', labelKey: 'personalNav.reports', group: 'main' },
  { to: '/personal/categories', labelKey: 'personalNav.categories', group: 'manage' },
  { to: '/personal/import', labelKey: 'personalNav.import', group: 'manage' },
  { to: '/personal/transfers', labelKey: 'personalNav.transfers', group: 'manage' }
] as const
