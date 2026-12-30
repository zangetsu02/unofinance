<script setup lang="ts">
const palette = useCommandPalette()
const help = useShortcutsHelp()
const { contexts, current } = useContexts()
const projectTo = computed(() => current.value.startsWith('project:') ? `/p/${current.value.slice('project:'.length)}` : null)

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
  <div class="grid h-dvh grid-cols-[232px_1fr] bg-bg text-sm text-text">
    <AppSidebar />
    <main class="overflow-auto">
      <div class="mx-auto w-full max-w-[1280px] pb-10">
        <slot />
      </div>
    </main>
    <CommandPalette />
    <ShortcutsHelp />
  </div>
</template>
