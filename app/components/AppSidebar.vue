<script setup lang="ts">
import { keyParts, shortcutKey } from '#shared/shortcuts'
import { PERSONAL_PAGES } from '#shared/personal-nav'
import { monthOf } from '#shared/project-math'
import type { Account, Txn } from '#shared/personal-types'
import { ArrowLeftRightIcon, ChartColumnIcon, InboxIcon, LandmarkIcon, LayoutDashboardIcon, ListIcon, LogOutIcon, ReceiptIcon, SearchIcon, ServerIcon, SettingsIcon, TagsIcon, UploadIcon, UsersIcon } from '@lucide/vue'

const { t } = useI18n()
const { contexts, current } = useContexts()
const { user, signOut } = useAuth()
const { open } = useCommandPalette()
const mac = useIsMac()
const today = useToday()
const paletteHint = computed(() => keyParts(shortcutKey('palette'), mac.value).join(mac.value ? '' : ' '))
const currentContext = computed(() => contexts.value.find(c => c.id === current.value) ?? contexts.value[0]!)
const route = useRoute()
const projectTo = computed(() => current.value.startsWith('project:') ? `/p/${current.value.slice('project:'.length)}` : null)
const personalIcons: Record<typeof PERSONAL_PAGES[number]['to'], typeof ListIcon> = {
  '/personal/transactions': ListIcon,
  '/personal/accounts': LandmarkIcon,
  '/personal/import': UploadIcon,
  '/personal/categories': TagsIcon,
  '/personal/transfers': ArrowLeftRightIcon,
  '/personal/bills': ReceiptIcon,
  '/personal/reports': ChartColumnIcon
}
const [movementsPage, ...mainPages] = PERSONAL_PAGES.filter(p => p.group === 'main')
const managePages = PERSONAL_PAGES.filter(p => p.group === 'manage')

// `accounts` is the key the pages refresh after a change, so balances here stay current.
const { data: accounts } = useFetch<Account[]>('/api/accounts', { key: 'accounts', default: () => [] })
// Available, not balance: it is the figure the bank app shows, with savings boxes set aside.
const total = computed(() => accounts.value.reduce((s, a) => s + a.availableCents, 0))
const reviewQuery = computed(() => ({ month: monthOf(today.value), uncategorized: '1' }))
const { data: review, refresh: refreshReview } = useFetch<Txn[]>('/api/transactions', { key: 'needs-review', query: reviewQuery, default: () => [] })
// Pages that change categories also refresh 'needs-review' themselves.
watch(() => route.path, () => refreshReview())
const reviewTo = computed(() => ({ path: '/personal/transactions', query: { uncategorized: '1' } }))
const reviewOn = computed(() => route.path === '/personal/transactions' && route.query.uncategorized === '1')

// An account's detail page keeps Accounts highlighted; the review view is its own entry, not Movements.
const isOn = (to: string) => (route.path === to || route.path.startsWith(`${to}/`)) && !(to === '/personal/transactions' && reviewOn.value)

// aria-current for links that match one exact path.
const page = (path: string) => (route.path === path ? 'page' : undefined)

const ring = 'outline-none focus-visible:ring-2 focus-visible:ring-acc'
const nav = 'outline-none focus-visible:ring-2 focus-visible:ring-acc flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-muted hover:bg-hover hover:text-text'
const on = 'bg-hover !text-text font-medium'
const section = 'px-2.5 pt-5 pb-1.5 text-meta font-medium text-faint'
const icon = 'size-4 shrink-0 stroke-[1.75]'
</script>

<template>
  <aside class="flex h-full min-h-0 flex-col overflow-y-auto border-r border-line bg-panel px-3 py-3">
    <ContextSwitcher />
    <button type="button" :class="[ring, 'mt-2 flex items-center gap-2 rounded-lg border border-line bg-bg px-2.5 py-1.5 text-left text-faint hover:border-line-strong']" @click="open">
      <SearchIcon aria-hidden="true" class="size-4 shrink-0" />
      <span class="truncate">{{ t('nav.search') }}</span>
      <kbd class="ml-auto shrink-0 rounded border border-line-strong bg-panel px-1.5 py-0.5 text-micro leading-none whitespace-nowrap text-muted">{{ paletteHint }}</kbd>
    </button>

    <nav class="mt-3 flex flex-col gap-0.5" :aria-label="currentContext.label">
      <NuxtLink :to="currentContext.to" :class="[nav, route.path === currentContext.to && on]" :aria-current="route.path === currentContext.to ? 'page' : undefined">
        <LayoutDashboardIcon aria-hidden="true" :class="icon" />{{ t('common.dashboard') }}
      </NuxtLink>
      <template v-if="projectTo">
        <NuxtLink :to="`${projectTo}/clients`" :class="[nav, route.path === `${projectTo}/clients` && on]" :aria-current="page(`${projectTo}/clients`)">
          <UsersIcon aria-hidden="true" :class="icon" />{{ t('nav.clients') }}
        </NuxtLink>
        <NuxtLink :to="`${projectTo}/resources`" :class="[nav, route.path === `${projectTo}/resources` && on]" :aria-current="page(`${projectTo}/resources`)">
          <ServerIcon aria-hidden="true" :class="icon" />{{ t('nav.resources') }}
        </NuxtLink>
      </template>
      <template v-else>
        <NuxtLink :to="movementsPage!.to" :class="[nav, isOn(movementsPage!.to) && on]" :aria-current="isOn(movementsPage!.to) ? 'page' : undefined">
          <ListIcon aria-hidden="true" :class="icon" />{{ t(movementsPage!.labelKey) }}
        </NuxtLink>
        <NuxtLink :to="reviewTo" :class="[nav, reviewOn && on]" :aria-current="reviewOn ? 'page' : undefined">
          <InboxIcon aria-hidden="true" :class="icon" />{{ t('nav.needsReview') }}
          <span v-if="review.length" class="ml-auto min-w-5 rounded-full bg-acc px-1.5 text-center text-meta font-semibold text-on-acc">{{ review.length }}</span>
        </NuxtLink>
        <NuxtLink v-for="p in mainPages" :key="p.to" :to="p.to" :class="[nav, isOn(p.to) && on]" :aria-current="isOn(p.to) ? 'page' : undefined">
          <component :is="personalIcons[p.to]" aria-hidden="true" :class="icon" />{{ t(p.labelKey) }}
        </NuxtLink>
      </template>
    </nav>

    <template v-if="!projectTo && accounts.length">
      <div :class="[section, 'flex items-baseline']">
        {{ t('nav.accounts') }}
        <MoneyAmount v-if="accounts.length > 1" :cents="total" class="ml-auto text-muted" />
      </div>
      <nav class="flex flex-col gap-0.5" :aria-label="t('nav.accounts')">
        <NuxtLink
          v-for="a in accounts"
          :key="a.id"
          :to="`/personal/accounts/${a.id}`"
          :class="[nav, 'py-1', route.path === `/personal/accounts/${a.id}` && on]"
          :aria-current="page(`/personal/accounts/${a.id}`)"
        >
          <span class="truncate">{{ a.name }}</span>
          <MoneyAmount :cents="a.availableCents" tone="debt" class="ml-auto text-text" />
        </NuxtLink>
      </nav>
    </template>

    <template v-if="!projectTo">
      <div :class="section">
        {{ t('nav.manage') }}
      </div>
      <nav class="flex flex-col gap-0.5" :aria-label="t('nav.manage')">
        <NuxtLink v-for="p in managePages" :key="p.to" :to="p.to" :class="[nav, isOn(p.to) && on]" :aria-current="isOn(p.to) ? 'page' : undefined">
          <component :is="personalIcons[p.to]" aria-hidden="true" :class="icon" />{{ t(p.labelKey) }}
        </NuxtLink>
      </nav>
    </template>

    <div class="mt-auto flex flex-col gap-0.5 pt-4">
      <NuxtLink to="/settings" :class="[nav, route.path === '/settings' && on]" :aria-current="page('/settings')">
        <SettingsIcon aria-hidden="true" :class="icon" />{{ t('common.settings') }}
      </NuxtLink>
      <div class="flex items-center gap-2 px-2.5 py-1.5 text-muted">
        <span class="truncate">{{ user?.name }}</span>
        <button type="button" :class="[ring, 'ml-auto flex items-center gap-1 rounded-md px-1.5 py-1 hover:bg-hover hover:text-text']" @click="signOut">
          <LogOutIcon aria-hidden="true" class="size-3.5" />{{ t('nav.signOut') }}
        </button>
      </div>
    </div>
  </aside>
</template>
