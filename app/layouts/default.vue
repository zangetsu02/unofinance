<script setup lang="ts">
import { MenuIcon } from '@lucide/vue'
const palette = useCommandPalette()
const help = useShortcutsHelp()
const { contexts, current } = useContexts()
const projectTo = computed(() => current.value.startsWith('project:') ? `/p/${current.value.slice('project:'.length)}` : null)
const { t } = useI18n()
const route = useRoute()
// Below md the sidebar is a drawer; any navigation closes it.
const drawerOpen = ref(false)
watch(() => route.fullPath, () => (drawerOpen.value = false))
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
  <div class="grid h-dvh grid-rows-[auto_1fr] bg-bg text-sm text-text md:grid-cols-[248px_1fr] md:grid-rows-1">
    <!-- Keyboard users would otherwise tab through the whole sidebar on every page. -->
    <a href="#main" class="btn-primary sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-1.5">{{ t('nav.skipToContent') }}</a>
    <AppSidebar class="hidden md:flex" />
    <header class="flex items-center gap-2 border-b border-line bg-panel px-3 py-2 md:hidden">
      <button type="button" class="grid size-9 place-items-center rounded-lg outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-acc" :aria-label="t('nav.openMenu')" @click="drawerOpen = true">
        <MenuIcon aria-hidden="true" class="size-5" />
      </button>
      <span class="truncate font-semibold">{{ currentLabel }}</span>
    </header>
    <Dialog :open="drawerOpen" @open-change="(v: boolean) => (drawerOpen = v)">
      <DialogBackdrop class="fixed inset-0 z-40 bg-bg/60 md:hidden" />
      <DialogContent class="drawer-left fixed inset-y-0 left-0 z-50 w-[min(300px,85vw)] shadow-lg md:hidden">
        <DialogTitle class="sr-only">
          {{ currentLabel }}
        </DialogTitle>
        <AppSidebar />
      </DialogContent>
    </Dialog>
    <!-- relative: absolutely positioned descendants (sr-only tables, hidden inputs) stay inside this scroller instead of stretching the document. -->
    <main id="main" tabindex="-1" class="relative min-h-0 overflow-auto outline-none">
      <div class="mx-auto w-full max-w-[1280px] pb-10">
        <slot />
      </div>
    </main>
    <CommandPalette />
    <ShortcutsHelp />
  </div>
</template>
