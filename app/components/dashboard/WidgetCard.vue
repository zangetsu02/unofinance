<script setup lang="ts">
/** A dashboard widget's frame: titled card with an optional link to the page that has the details. */
import { ArrowRightIcon } from '@lucide/vue'

defineProps<{ title: string, to?: string, linkLabel?: string }>()
</script>

<template>
  <section class="card flex flex-col overflow-hidden">
    <div class="flex items-center gap-2 px-4 pt-3.5 pb-2.5">
      <h2 class="text-section text-text">
        {{ title }}
      </h2>
      <NuxtLink v-if="to" :to="to" class="ml-auto inline-flex items-center gap-1 rounded text-meta text-muted outline-none hover:text-text focus-visible:ring-2 focus-visible:ring-acc">
        {{ linkLabel }}<ArrowRightIcon aria-hidden="true" class="size-3.5" />
      </NuxtLink>
    </div>
    <slot />
  </section>
</template>
