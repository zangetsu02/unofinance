<script setup lang="ts">
defineProps<{ context: string, page: string }>()
</script>

<template>
  <header class="sticky top-0 z-5 flex h-11 items-center gap-2.5 border-b border-line bg-bg/90 px-5 backdrop-blur">
    <nav aria-label="Percorso" class="text-muted">
      {{ context }} › <b class="font-semibold text-text">{{ page }}</b>
    </nav>
    <slot />
  </header>
</template>
