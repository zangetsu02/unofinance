<script setup lang="ts">
import { ChevronLeftIcon, MenuIcon, SearchIcon } from '@lucide/vue'
const palette = useCommandPalette()
const help = useShortcutsHelp()
const { contexts, current } = useContexts()
const projectTo = computed(() => current.value.startsWith('project:') ? `/p/${current.value.slice('project:'.length)}` : null)
const { t } = useI18n()
const route = useRoute()
// Below md the sidebar is a drawer; any navigation closes it.
const drawerOpen = ref(false)
watch(() => route.fullPath, () => (drawerOpen.value = false))
const topButton = 'grid size-10 place-items-center rounded-lg outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-acc'
// A detail page names its parent with `definePageMeta({ back })`; installed on iOS there is no browser back button.
const backTo = computed(() => route.meta.back as string | undefined)
const currentLabel = computed(() => contexts.value.find(c => c.id === current.value)?.label)

useShortcuts({
  'mod+k': () => (palette.isOpen.value ? palette.close() : palette.open()),
  '?': help.open,
  'g d': () => navigateTo(contexts.value.find(c => c.id === current.value)?.to ?? '/personal'),
  'g c': () => projectTo.value && navigateTo(`${projectTo.value}/clients`),
  'g r': () => projectTo.value && navigateTo(`${projectTo.value}/resources`),
  'g p': () => navigateTo('/projects'),
  'g t': () => navigateTo('/personal/transactions')
})
</script>

<template>
  <div class="grid h-dvh grid-rows-[auto_1fr_auto] bg-bg text-sm text-text md:grid-cols-[248px_1fr] md:grid-rows-1">
    <!-- Keyboard users would otherwise tab through the whole sidebar on every page. -->
    <a href="#main" class="btn-primary sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-1.5">{{ t('nav.skipToContent') }}</a>
    <AppSidebar class="hidden md:flex" />
    <header class="flex items-center gap-2 border-b select-none border-line bg-panel px-3 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 md:hidden">
      <NuxtLink v-if="backTo" :to="backTo" :class="topButton" :aria-label="t('nav.back')">
        <ChevronLeftIcon aria-hidden="true" class="size-6" />
      </NuxtLink>
      <button v-else type="button" :class="topButton" :aria-label="t('nav.openMenu')" @click="drawerOpen = true">
        <MenuIcon aria-hidden="true" class="size-5" />
      </button>
      <span class="truncate text-section">{{ currentLabel }}</span>
      <button type="button" :class="[topButton, 'ml-auto']" :aria-label="t('nav.search')" @click="palette.open">
        <SearchIcon aria-hidden="true" class="size-5" />
      </button>
    </header>
    <!-- A Drawer, not a Dialog: it follows the finger and closes with a swipe back to its edge. -->
    <Drawer side="left" :open="drawerOpen" @open-change="(v: boolean) => (drawerOpen = v)">
      <DrawerBackdrop class="bg-bg/60 md:hidden" />
      <DrawerContent class="h-full w-[min(300px,85vw)] bg-panel pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] shadow-lg md:hidden">
        <DrawerTitle class="sr-only">
          {{ currentLabel }}
        </DrawerTitle>
        <AppSidebar />
      </DrawerContent>
    </Drawer>
    <!-- relative: absolutely positioned descendants (sr-only tables, hidden inputs) stay inside this scroller instead of stretching the document. -->
    <main id="main" tabindex="-1" class="relative min-h-0 overflow-auto overscroll-y-contain outline-none">
      <div class="mx-auto w-full max-w-[1280px] pb-10">
        <slot />
      </div>
    </main>
    <AppTabBar class="md:hidden" @more="drawerOpen = true" />
    <CommandPalette />
    <ShortcutsHelp />
  </div>
</template>
