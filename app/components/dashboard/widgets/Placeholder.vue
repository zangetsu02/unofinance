<script setup lang="ts">
const { t } = useI18n()
defineProps<{ title: string, plan: string }>()
</script>

<template>
  <section class="rounded-lg border border-line bg-panel p-4">
    <h2 class="font-semibold">
      {{ title }}
    </h2>
    <p class="mt-1 text-muted">
      {{ t('widgets.planNote', { plan }) }}
    </p>
  </section>
</template>
