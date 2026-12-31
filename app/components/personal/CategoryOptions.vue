<script setup lang="ts">
/**
 * The options of a category `Select`, to render inside its `SelectContent`: each parent with its colour and icon,
 * its children indented under it, spending and income under their own heading when both are present.
 * Pass the Select `categorySelectItems(categories)` as `items`, so its order and labels match.
 */
import { CheckIcon } from '@lucide/vue'
import type { Category } from '#shared/personal-types'

const props = defineProps<{ categories: Category[] }>()
const { t } = useI18n()
const groups = computed(() => categoryTree(props.categories))
</script>

<template>
  <SelectGroup v-for="g in groups" :key="g.kind">
    <SelectGroupLabel v-if="groups.length > 1" class="option-group-label">
      {{ t(`transactions.kinds.${g.kind}`) }}
    </SelectGroupLabel>
    <template v-for="{ parent, children } in g.branches" :key="parent.id">
      <SelectItem :value="parent.id" class="option">
        <span aria-hidden="true" :data-hue="parent.color" class="grid size-5 shrink-0 place-items-center rounded-md bg-(--hue-bg) text-(--hue-fg)">
          <PersonalCategoryIcon :name="parent.icon" class="size-3.5" />
        </span>
        <span class="truncate">{{ parent.name }}</span>
        <SelectItemIndicator class="ml-auto pl-2">
          <CheckIcon aria-hidden="true" class="size-3.5" />
        </SelectItemIndicator>
      </SelectItem>
      <!-- Children line up under the parent's name: 20px icon + 8px gap. -->
      <SelectItem v-for="c in children" :key="c.id" :value="c.id" class="option pl-9 text-muted data-highlighted:text-text">
        <PersonalCategoryIcon :name="c.icon" :data-hue="c.color" class="size-3.5 shrink-0 text-(--hue-fg)" />
        <span class="truncate"><span class="sr-only">{{ parent.name }} › </span>{{ c.name }}</span>
        <SelectItemIndicator class="ml-auto pl-2 text-text">
          <CheckIcon aria-hidden="true" class="size-3.5" />
        </SelectItemIndicator>
      </SelectItem>
    </template>
  </SelectGroup>
</template>
