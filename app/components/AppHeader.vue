<script setup lang="ts">
defineProps<{ page: string }>()
</script>

<template>
  <header class="flex min-h-18 flex-wrap items-center gap-3 px-5 pt-6 pb-2">
    <h1 class="text-page text-text">
      {{ page }}
    </h1>
    <slot />
  </header>
</template>
