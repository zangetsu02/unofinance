<script setup lang="ts">
import { CheckIcon, SlidersHorizontalIcon } from '@lucide/vue'

const { t } = useI18n()
const editing = defineModel<boolean>({ required: true })
</script>

<template>
  <button
    type="button"
    :aria-pressed="editing"
    class="ml-auto inline-flex items-center gap-1.5 rounded-md border border-line px-2.5 py-1 outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-acc aria-pressed:border-line-strong aria-pressed:bg-hover"
    @click="editing = !editing"
  >
    <CheckIcon v-if="editing" aria-hidden="true" class="size-3.5" />
    <SlidersHorizontalIcon v-else aria-hidden="true" class="size-3.5" />
    {{ t(editing ? 'widgets.done' : 'widgets.edit') }}
  </button>
</template>
