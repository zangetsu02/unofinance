<script setup lang="ts">
defineProps<{ title: string, plan: 'Progetti' | 'Finanze' }>()
</script>

<template>
  <section class="rounded-lg border border-line bg-panel p-4">
    <h2 class="font-semibold">
      {{ title }}
    </h2>
    <p class="mt-1 text-muted">
      Disponibile con il piano {{ plan }}
    </p>
  </section>
</template>
