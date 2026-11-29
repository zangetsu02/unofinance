<script setup lang="ts">
const palette = useCommandPalette()
const help = useShortcutsHelp()
const { contexts, current } = useContexts()

useShortcuts({
  'mod+k': () => (palette.isOpen.value ? palette.close() : palette.open()),
  '?': help.open,
  'g d': () => navigateTo(contexts.value.find(c => c.id === current.value)?.to ?? '/personal')
})
</script>

<template>
  <div class="grid h-dvh grid-cols-[232px_1fr] bg-bg text-[13px] leading-[1.45] text-text">
    <AppSidebar />
    <main class="overflow-auto">
      <slot />
    </main>
    <CommandPalette />
    <ShortcutsHelp />
  </div>
</template>
