import type { CategoryStyle } from './category-style'

type Name = { it: string, en: string }
type Child = { name: Name, icon: CategoryStyle['icon'] }

/** Seeded in the request locale the first time the user has no categories. Children take their parent's colour. */
export const DEFAULT_CATEGORIES: ({ kind: 'expense' | 'income', name: Name, children: Child[] } & CategoryStyle)[] = [
  { kind: 'expense', color: 'indigo', icon: 'house', name: { it: 'Casa', en: 'Home' }, children: [
    { name: { it: 'Affitto o mutuo', en: 'Rent or mortgage' }, icon: 'key-round' }, { name: { it: 'Bollette', en: 'Utilities' }, icon: 'zap' }, { name: { it: 'Manutenzione', en: 'Maintenance' }, icon: 'wrench' }
  ] },
  { kind: 'expense', color: 'orange', icon: 'shopping-cart', name: { it: 'Spesa', en: 'Groceries' }, children: [] },
  { kind: 'expense', color: 'cyan', icon: 'car', name: { it: 'Trasporti', en: 'Transport' }, children: [
    { name: { it: 'Carburante', en: 'Fuel' }, icon: 'fuel' }, { name: { it: 'Mezzi pubblici', en: 'Public transport' }, icon: 'bus' }, { name: { it: 'Auto', en: 'Car' }, icon: 'car' }
  ] },
  { kind: 'expense', color: 'coral', icon: 'utensils', name: { it: 'Ristoranti e bar', en: 'Restaurants and bars' }, children: [] },
  { kind: 'expense', color: 'teal', icon: 'heart-pulse', name: { it: 'Salute', en: 'Health' }, children: [] },
  { kind: 'expense', color: 'pink', icon: 'sparkles', name: { it: 'Svago', en: 'Leisure' }, children: [{ name: { it: 'Abbonamenti', en: 'Subscriptions' }, icon: 'repeat' }, { name: { it: 'Viaggi', en: 'Travel' }, icon: 'plane' }] },
  { kind: 'expense', color: 'amber', icon: 'shopping-bag', name: { it: 'Shopping', en: 'Shopping' }, children: [] },
  { kind: 'expense', color: 'brown', icon: 'landmark', name: { it: 'Tasse e commissioni', en: 'Taxes and fees' }, children: [] },
  { kind: 'expense', color: 'slate', icon: 'tag', name: { it: 'Altro', en: 'Other' }, children: [] },
  { kind: 'income', color: 'green', icon: 'banknote', name: { it: 'Stipendio', en: 'Salary' }, children: [] },
  { kind: 'income', color: 'lime', icon: 'briefcase', name: { it: 'Freelance', en: 'Freelance' }, children: [] },
  { kind: 'income', color: 'blue', icon: 'coins', name: { it: 'Altre entrate', en: 'Other income' }, children: [] }
]
