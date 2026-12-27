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
    <Select :items="items" :value="model" :placeholder="placeholder" @value-change="(v: string | null) => (model = v)">
      <SelectTrigger class="flex min-w-40 items-center justify-between gap-2 rounded-md border border-line-strong bg-bg px-2 py-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-acc data-placeholder:text-muted">
        <SelectValue class="truncate" />
        <ChevronDownIcon aria-hidden="true" class="size-3.5 shrink-0 text-muted" />
      </SelectTrigger>
      <SelectContent class="z-50 max-h-(--available-height) min-w-(--anchor-width) overflow-y-auto rounded-md border border-line-strong bg-panel p-1 text-[13px] text-text shadow-lg">
        <SelectItem
          v-for="item in items"
          :key="item.value"
          :value="item.value"
          class="flex cursor-default items-center justify-between gap-3 rounded px-2 py-1 outline-none data-highlighted:bg-hover"
        >
          {{ item.label }}
          <SelectItemIndicator>
            <CheckIcon aria-hidden="true" class="size-3.5" />
          </SelectItemIndicator>
        </SelectItem>
      </SelectContent>
    </Select>
  </Field>
</template>
