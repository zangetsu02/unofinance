<script setup lang="ts">
/**
 * A category as a coloured pill (icon + label), or a dashed "uncategorized" pill when `category` is null.
 * `label` overrides the name, e.g. "Home › Utilities" from `categoryLabels`.
 */
import type { Category } from '#shared/personal-types'

defineProps<{ category: Pick<Category, 'name' | 'color' | 'icon'> | null, label?: string }>()
const { t } = useI18n()
</script>

<template>
  <span
    v-if="category"
    :data-hue="category.color"
    class="inline-flex max-w-full items-center gap-1.5 rounded-full bg-(--hue-bg) py-0.5 pr-2.5 pl-2 text-meta font-medium text-(--hue-fg)"
  >
    <PersonalCategoryIcon :name="category.icon" class="size-3.5 shrink-0 stroke-2" />
    <span class="truncate">{{ label ?? category.name }}</span>
  </span>
  <span v-else class="inline-flex items-center gap-1.5 rounded-full border whitespace-nowrap border-dashed border-warn/70 py-0.5 pr-2.5 pl-2 text-meta font-medium text-warn">
    {{ t('transactions.uncategorized') }}
  </span>
</template>
