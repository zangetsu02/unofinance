<script setup lang="ts">
/** A dashboard widget's frame: titled panel with an optional link to the page that has the details. */
defineProps<{ title: string, to?: string, linkLabel?: string }>()
</script>

<template>
  <section class="overflow-hidden rounded-lg border border-line bg-panel">
    <div class="flex items-center gap-2 border-b border-line px-3.5 py-2.5 text-xs">
      <h2 class="font-semibold text-muted">
        {{ title }}
      </h2>
      <NuxtLink v-if="to" :to="to" class="ml-auto rounded text-faint outline-none hover:text-text focus-visible:ring-2 focus-visible:ring-acc">
        {{ linkLabel }}
      </NuxtLink>
    </div>
    <slot />
  </section>
</template>
