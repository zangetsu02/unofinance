<script setup lang="ts">
import { ChartColumnIcon, LandmarkIcon, LayoutDashboardIcon, ListIcon, MenuIcon, ServerIcon, UsersIcon } from '@lucide/vue'

defineEmits<{ more: [] }>()
const { t } = useI18n()
const { contexts, current } = useContexts()
const route = useRoute()
const reviewCount = useNeedsReview()
const home = computed(() => contexts.value.find(c => c.id === current.value)?.to ?? '/personal')
const projectTo = computed(() => current.value.startsWith('project:') ? `/p/${current.value.slice('project:'.length)}` : null)

// Four daily destinations plus "More" (the drawer), within the 3–5 tabs both iOS and Material allow.
const tabs = computed(() => [
  { to: home.value, label: t('common.dashboard'), icon: LayoutDashboardIcon, badge: 0 },
  ...(projectTo.value
    ? [
        { to: `${projectTo.value}/clients`, label: t('nav.clients'), icon: UsersIcon, badge: 0 },
        { to: `${projectTo.value}/resources`, label: t('nav.resources'), icon: ServerIcon, badge: 0 }
      ]
    : [
        { to: '/personal/transactions', label: t('personalNav.transactions'), icon: ListIcon, badge: reviewCount.value },
        { to: '/personal/accounts', label: t('personalNav.accounts'), icon: LandmarkIcon, badge: 0 },
        { to: '/personal/reports', label: t('personalNav.reports'), icon: ChartColumnIcon, badge: 0 }
      ])
])
const isOn = (to: string) => to === home.value ? route.path === to : route.path === to || route.path.startsWith(`${to}/`)
const tab = 'flex h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-lg text-meta font-medium outline-none focus-visible:ring-2 focus-visible:ring-acc'
const indicator = 'relative grid h-8 w-16 place-items-center rounded-full transition-colors duration-200'
</script>

<template>
  <nav :aria-label="t('nav.tabs')" class="flex border-t border-line bg-panel px-1 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] select-none">
    <NuxtLink
      v-for="item in tabs"
      :key="item.to"
      :to="item.to"
      :class="[tab, isOn(item.to) ? 'text-text' : 'text-muted']"
      :aria-current="isOn(item.to) ? 'page' : undefined"
    >
      <span :class="[indicator, isOn(item.to) && 'bg-acc-soft']">
        <component :is="item.icon" aria-hidden="true" class="size-6 stroke-[1.75]" />
        <span v-if="item.badge" class="absolute top-0 left-[calc(50%+4px)] min-w-4 rounded-full bg-acc px-1 text-center text-micro font-semibold text-on-acc">
          {{ item.badge }}<span class="sr-only"> {{ t('nav.needsReview') }}</span>
        </span>
      </span>
      <span class="max-w-full truncate">{{ item.label }}</span>
    </NuxtLink>
    <button type="button" :class="[tab, 'text-muted']" @click="$emit('more')">
      <span :class="indicator">
        <MenuIcon aria-hidden="true" class="size-6 stroke-[1.75]" />
      </span>
      <span>{{ t('nav.more') }}</span>
    </button>
  </nav>
</template>
