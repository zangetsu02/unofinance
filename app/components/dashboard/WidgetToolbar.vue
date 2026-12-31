<script setup lang="ts">
/** The bar over a widget while the dashboard is being customised: its name, move up/down, show/hide. */
import { ArrowDown, ArrowUp, EyeIcon, EyeOffIcon } from '@lucide/vue'

defineProps<{ label: string, visible: boolean, first: boolean, last: boolean }>()
const emit = defineEmits<{ move: [by: -1 | 1], toggle: [] }>()
const { t } = useI18n()
</script>

<template>
  <div class="flex items-center gap-1 pb-1.5 pl-1">
    <span :class="['truncate text-meta font-medium', visible ? 'text-text' : 'text-muted']">{{ label }}</span>
    <span v-if="!visible" class="text-meta text-faint">· {{ t('widgets.hidden') }}</span>
    <span class="ml-auto flex items-center">
      <button type="button" data-move="up" :aria-label="t('widgets.moveUp')" :disabled="first" class="icon-btn" @click="emit('move', -1)">
        <ArrowUp class="size-4" aria-hidden="true" />
      </button>
      <button type="button" data-move="down" :aria-label="t('widgets.moveDown')" :disabled="last" class="icon-btn" @click="emit('move', 1)">
        <ArrowDown class="size-4" aria-hidden="true" />
      </button>
      <button type="button" :aria-pressed="visible" :aria-label="t('widgets.show', { name: label })" class="icon-btn" @click="emit('toggle')">
        <EyeIcon v-if="visible" class="size-4" aria-hidden="true" />
        <EyeOffIcon v-else class="size-4" aria-hidden="true" />
      </button>
    </span>
  </div>
</template>
