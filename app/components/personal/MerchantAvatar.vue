<script setup lang="ts">
/** The first letter of a movement's description in a circle tinted with its category colour (neutral when uncategorized). */
import type { CategoryHue } from '#shared/theme'

const props = defineProps<{ text: string, hue?: CategoryHue | null }>()
const initial = computed(() => props.text.trim().match(/\p{L}|\p{N}/u)?.[0]?.toUpperCase() ?? '·')
</script>

<template>
  <span
    :data-hue="hue ?? 'slate'"
    aria-hidden="true"
    class="grid size-8 shrink-0 place-items-center rounded-full bg-(--hue-bg) text-[13px] font-semibold text-(--hue-fg)"
  >{{ initial }}</span>
</template>
