<script setup lang="ts">
/**
 * What a list, chart or card shows when it has nothing yet: an icon, what is missing and, when useful, how to get it.
 * It grows to fill its container, so a card that is taller than its content is not left with a hole.
 */
import type { Component } from 'vue'

defineProps<{ icon: Component, title: string, text?: string, tone?: 'pos' }>()
</script>

<template>
  <div class="flex grow flex-col items-center justify-center gap-1 px-6 py-8 text-center">
    <span :class="['mb-2 grid size-11 place-items-center rounded-full border border-line bg-raise', tone === 'pos' ? 'text-pos' : 'text-muted']">
      <component :is="icon" aria-hidden="true" class="size-5" :stroke-width="1.75" />
    </span>
    <p class="font-medium text-text">
      {{ title }}
    </p>
    <p v-if="text" class="max-w-sm text-muted">
      {{ text }}
    </p>
    <div v-if="$slots.default" class="mt-3">
      <slot />
    </div>
  </div>
</template>
