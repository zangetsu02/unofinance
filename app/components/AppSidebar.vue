<script setup lang="ts">
import { keyParts, shortcutKey } from '#shared/shortcuts'
import { BriefcaseIcon, FolderKanbanIcon, LayoutDashboardIcon, LogOutIcon, SearchIcon, ServerIcon, SettingsIcon, UsersIcon, WalletIcon } from '@lucide/vue'

const { t } = useI18n()
const { contexts, current } = useContexts()
const { user, signOut } = useAuth()
const { open } = useCommandPalette()
const mac = useIsMac()
const paletteHint = computed(() => keyParts(shortcutKey('palette'), mac.value).join(mac.value ? '' : ' '))
const currentContext = computed(() => contexts.value.find(c => c.id === current.value) ?? contexts.value[0]!)
const route = useRoute()
const projectTo = computed(() => current.value.startsWith('project:') ? `/p/${current.value.slice('project:'.length)}` : null)

const ring = 'outline-none focus-visible:ring-2 focus-visible:ring-acc'
const nav = 'outline-none focus-visible:ring-2 focus-visible:ring-acc flex items-center gap-2 rounded-md px-2 py-[5px] text-muted hover:bg-hover hover:text-text'
const on = 'bg-hover !text-text'
</script>

<template>
  <aside class="flex min-h-0 flex-col gap-0.5 overflow-y-auto border-r border-line bg-panel px-2 py-2.5">
    <ContextSwitcher />
    <button type="button" :class="[ring, 'mt-1.5 mb-2.5 flex items-center gap-2 rounded-md border border-line px-2 py-1.5 text-faint hover:bg-hover']" @click="open">
      <SearchIcon aria-hidden="true" class="size-3.5" />{{ t('nav.search') }}
      <kbd class="ml-auto rounded border border-b-2 border-line-strong bg-panel px-1.5 py-0.5 text-[11px] leading-none text-muted">{{ paletteHint }}</kbd>
    </button>

    <div class="px-2 pt-3 pb-1 text-[11px] font-semibold text-faint">
      {{ t('nav.contexts') }}
    </div>
    <NuxtLink v-for="c in contexts" :key="c.id" :to="c.to" :class="[nav, c.id === current && on]" :aria-current="c.id === current ? 'page' : undefined">
      <WalletIcon v-if="c.id === 'personal'" aria-hidden="true" class="size-[15px] stroke-[1.6]" />
      <BriefcaseIcon v-else aria-hidden="true" class="size-[15px] stroke-[1.6]" />
      <span class="truncate">{{ c.label }}</span>
    </NuxtLink>
    <NuxtLink to="/projects" :class="[nav, route.path === '/projects' && on]" :aria-current="route.path === '/projects' ? 'page' : undefined">
      <FolderKanbanIcon aria-hidden="true" class="size-[15px] stroke-[1.6]" />{{ t('nav.projects') }}
    </NuxtLink>

    <div class="truncate px-2 pt-3 pb-1 text-[11px] font-semibold text-faint">
      {{ currentContext.label }}
    </div>
    <NuxtLink :to="currentContext.to" :class="[nav, route.path === currentContext.to && on]">
      <LayoutDashboardIcon aria-hidden="true" class="size-[15px] stroke-[1.6]" />{{ t('common.dashboard') }}
    </NuxtLink>
    <template v-if="projectTo">
      <NuxtLink :to="`${projectTo}/clients`" :class="[nav, route.path === `${projectTo}/clients` && on]">
        <UsersIcon aria-hidden="true" class="size-[15px] stroke-[1.6]" />{{ t('nav.clients') }}
      </NuxtLink>
      <NuxtLink :to="`${projectTo}/resources`" :class="[nav, route.path === `${projectTo}/resources` && on]">
        <ServerIcon aria-hidden="true" class="size-[15px] stroke-[1.6]" />{{ t('nav.resources') }}
      </NuxtLink>
    </template>

    <NuxtLink to="/settings" :class="[nav, 'mt-auto', route.path === '/settings' && on]">
      <SettingsIcon aria-hidden="true" class="size-[15px] stroke-[1.6]" />{{ t('common.settings') }}
    </NuxtLink>
    <div class="flex items-center gap-2 p-2 text-xs text-muted">
      <span class="truncate">{{ user?.name }}</span>
      <button type="button" :class="[ring, 'ml-auto flex items-center gap-1 rounded-md px-1.5 py-1 hover:bg-hover hover:text-text']" @click="signOut">
        <LogOutIcon aria-hidden="true" class="size-3.5" />{{ t('nav.signOut') }}
      </button>
    </div>
  </aside>
</template>
