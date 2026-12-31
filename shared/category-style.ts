import type { CategoryHue } from './theme'

/** Lucide icon names a category can use; app/components/personal/CategoryIcon.vue maps each to its component. */
export const CATEGORY_ICONS = [
  'tag', 'house', 'key-round', 'zap', 'wrench', 'shopping-cart', 'shopping-bag', 'car', 'fuel', 'bus', 'utensils', 'coffee',
  'heart-pulse', 'pill', 'sparkles', 'repeat', 'plane', 'film', 'music', 'gamepad-2', 'book-open', 'graduation-cap', 'baby',
  'dog', 'dumbbell', 'shirt', 'gift', 'smartphone', 'wifi', 'landmark', 'shield', 'piggy-bank', 'banknote', 'briefcase', 'coins', 'receipt', 'cigarette'
] as const
export type CategoryIconName = (typeof CATEGORY_ICONS)[number]

export type CategoryStyle = { color: CategoryHue, icon: CategoryIconName }
