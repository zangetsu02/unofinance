<script setup lang="ts">
/**
 * Labelled single-choice ui-sdk `Select`. Renders its own `Field`, so don't wrap it in another one.
 *
 * - `v-model`: the chosen item's `value`, or `null` for none.
 * - `label` (required): the visible label. `items` (required): `{ value, label }` in display order.
 * - `placeholder`: shown while nothing is chosen.
 *
 * @example <SelectField v-model="accountId" :label="t('import.account')" :items="accountItems" />
 */
import { CheckIcon, ChevronDownIcon } from '@lucide/vue'

defineProps<{ label: string, items: { value: string, label: string }[], placeholder?: string }>()
const model = defineModel<string | null>({ required: true })
</script>

<template>
  <Field class="flex flex-col gap-1">
    <FieldLabel class="text-muted">
      {{ label }}
    </FieldLabel>
    <Select presentation="auto" :items="items" :value="model" :placeholder="placeholder" @value-change="(v: string | null) => (model = v)">
      <SelectTrigger class="select-trigger min-w-40">
        <SelectValue class="truncate" />
        <ChevronDownIcon aria-hidden="true" class="size-3.5 shrink-0 text-muted" />
      </SelectTrigger>
      <SelectContent class="popup z-50 min-w-(--anchor-width)">
        <SelectItem
          v-for="item in items"
          :key="item.value"
          :value="item.value"
          class="option"
        >
          <span class="truncate">{{ item.label }}</span>
          <SelectItemIndicator class="ml-auto pl-2">
            <CheckIcon aria-hidden="true" class="size-3.5" />
          </SelectItemIndicator>
        </SelectItem>
      </SelectContent>
    </Select>
  </Field>
</template>
