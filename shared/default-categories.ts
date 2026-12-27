type Name = { it: string, en: string }

/** Seeded in the request locale the first time the user has no categories. */
export const DEFAULT_CATEGORIES: { kind: 'expense' | 'income', name: Name, children: Name[] }[] = [
  { kind: 'expense', name: { it: 'Casa', en: 'Home' }, children: [
    { it: 'Affitto o mutuo', en: 'Rent or mortgage' }, { it: 'Bollette', en: 'Utilities' }, { it: 'Manutenzione', en: 'Maintenance' }
  ] },
  { kind: 'expense', name: { it: 'Spesa', en: 'Groceries' }, children: [] },
  { kind: 'expense', name: { it: 'Trasporti', en: 'Transport' }, children: [
    { it: 'Carburante', en: 'Fuel' }, { it: 'Mezzi pubblici', en: 'Public transport' }, { it: 'Auto', en: 'Car' }
  ] },
  { kind: 'expense', name: { it: 'Ristoranti e bar', en: 'Restaurants and bars' }, children: [] },
  { kind: 'expense', name: { it: 'Salute', en: 'Health' }, children: [] },
  { kind: 'expense', name: { it: 'Svago', en: 'Leisure' }, children: [{ it: 'Abbonamenti', en: 'Subscriptions' }, { it: 'Viaggi', en: 'Travel' }] },
  { kind: 'expense', name: { it: 'Shopping', en: 'Shopping' }, children: [] },
  { kind: 'expense', name: { it: 'Tasse e commissioni', en: 'Taxes and fees' }, children: [] },
  { kind: 'expense', name: { it: 'Altro', en: 'Other' }, children: [] },
  { kind: 'income', name: { it: 'Stipendio', en: 'Salary' }, children: [] },
  { kind: 'income', name: { it: 'Freelance', en: 'Freelance' }, children: [] },
  { kind: 'income', name: { it: 'Altre entrate', en: 'Other income' }, children: [] }
]
