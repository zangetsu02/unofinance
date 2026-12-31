<script setup lang="ts">
import { BabyIcon, BanknoteIcon, BookOpenIcon, BriefcaseIcon, BusIcon, CarIcon, CigaretteIcon, CoffeeIcon, CoinsIcon, DogIcon, DumbbellIcon, FilmIcon, FuelIcon, Gamepad2Icon, GiftIcon, GraduationCapIcon, HeartPulseIcon, HouseIcon, KeyRoundIcon, LandmarkIcon, MusicIcon, PiggyBankIcon, PillIcon, PlaneIcon, ReceiptIcon, RepeatIcon, ShieldIcon, ShirtIcon, ShoppingBagIcon, ShoppingCartIcon, SmartphoneIcon, SparklesIcon, TagIcon, UtensilsIcon, WifiIcon, WrenchIcon, ZapIcon } from '@lucide/vue'
import type { Component } from 'vue'
import type { CategoryIconName } from '#shared/category-style'

defineProps<{ name: CategoryIconName }>()
const icons: Record<CategoryIconName, Component> = {
  'tag': TagIcon,
  'house': HouseIcon,
  'key-round': KeyRoundIcon,
  'zap': ZapIcon,
  'wrench': WrenchIcon,
  'shopping-cart': ShoppingCartIcon,
  'shopping-bag': ShoppingBagIcon,
  'car': CarIcon,
  'fuel': FuelIcon,
  'bus': BusIcon,
  'utensils': UtensilsIcon,
  'coffee': CoffeeIcon,
  'heart-pulse': HeartPulseIcon,
  'pill': PillIcon,
  'sparkles': SparklesIcon,
  'repeat': RepeatIcon,
  'plane': PlaneIcon,
  'film': FilmIcon,
  'music': MusicIcon,
  'gamepad-2': Gamepad2Icon,
  'book-open': BookOpenIcon,
  'graduation-cap': GraduationCapIcon,
  'baby': BabyIcon,
  'dog': DogIcon,
  'dumbbell': DumbbellIcon,
  'shirt': ShirtIcon,
  'gift': GiftIcon,
  'smartphone': SmartphoneIcon,
  'wifi': WifiIcon,
  'landmark': LandmarkIcon,
  'shield': ShieldIcon,
  'piggy-bank': PiggyBankIcon,
  'banknote': BanknoteIcon,
  'briefcase': BriefcaseIcon,
  'coins': CoinsIcon,
  'receipt': ReceiptIcon,
  'cigarette': CigaretteIcon
}
</script>

<template>
  <component :is="icons[name] ?? TagIcon" aria-hidden="true" />
</template>
