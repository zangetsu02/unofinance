<script setup lang="ts">
/**
 * Edits the CSV options of an import template, with the first rows of `text` as a table so columns are picked by header name.
 *
 * - `v-model:options`: the template options; every change assigns a new object.
 * - `text` (required): the decoded CSV text.
 */
import { MinusIcon, PlusIcon } from '@lucide/vue'
import { Switch, SwitchThumb } from '@ui-sdk/vue/switch'
import { parseCsv } from '#shared/csv'
import type { DateFormat, ImportTemplateOptions } from '#shared/personal-types'

const SAMPLE_ROWS = 10
const MAX_SKIP_ROWS = 50 // as `importOptionsInput` on the server
const DATE_FORMATS: DateFormat[] = ['DD/MM/YYYY', 'DD-MM-YYYY', 'DD.MM.YYYY', 'YYYY-MM-DD', 'MM/DD/YYYY', 'DD/MM/YY']
const NO_NOTE = 'none'

const props = defineProps<{ text: string }>()
const options = defineModel<ImportTemplateOptions>('options', { required: true })
const { t } = useI18n()

const set = (patch: Partial<ImportTemplateOptions>) => (options.value = { ...options.value, ...patch })

const sample = computed(() => {
  const { delimiter, skipRows, hasHeader } = options.value
  const records = parseCsv(props.text, delimiter).slice(skipRows, skipRows + SAMPLE_ROWS + (hasHeader ? 1 : 0))
  return hasHeader ? { header: records[0] ?? [], rows: records.slice(1) } : { header: [], rows: records }
})
const columnCount = computed(() => Math.max(sample.value.header.length, ...sample.value.rows.map(r => r.length)))
const columnName = (i: number) => sample.value.header[i]?.trim() || t('import.column', { n: i + 1 })
const columnItems = computed(() => Array.from({ length: columnCount.value }, (_, i) => ({ value: String(i), label: columnName(i) })))

const split = computed(() => !('amount' in options.value.columns))
type ColumnRole = 'date' | 'description' | 'amount' | 'inflow' | 'outflow' | 'note'
const roles = computed<ColumnRole[]>(() => ['date', 'description', ...(split.value ? ['inflow', 'outflow'] as const : ['amount'] as const)])
type Columns = Partial<Record<ColumnRole, number>> & { date: number, description: number }
const columnOf = (role: ColumnRole) => (options.value.columns as Columns)[role]
const roleOf = (i: number) => [...roles.value, 'note' as const].find(r => columnOf(r) === i)

function setColumn(role: ColumnRole, value: string | null) {
  if (value === null) return
  const columns: Columns = { ...options.value.columns }
  if (value === NO_NOTE) delete columns.note
  else columns[role] = Number(value)
  set({ columns: columns as ImportTemplateOptions['columns'] })
}
function setSplit(on: boolean) {
  const { amount, inflow, outflow: _, ...base } = options.value.columns as Columns
  const at = amount ?? inflow ?? 0
  set({ columns: on ? { ...base, inflow: at, outflow: at + 1 } : { ...base, amount: at } })
}

const ring = 'outline-none focus-visible:ring-2 focus-visible:ring-acc'
const seg = {
  root: 'relative inline-flex w-fit isolate rounded-md border border-line bg-panel p-0.5',
  indicator: 'absolute -z-10 rounded bg-hover top-(--segmented-control-indicator-top) left-(--segmented-control-indicator-left) w-(--segmented-control-indicator-width) h-(--segmented-control-indicator-height)',
  item: 'min-w-8 rounded border border-transparent px-3 py-1 text-muted outline-none focus-visible:ring-2 focus-visible:ring-acc data-[checked]:border-line-strong data-[checked]:font-semibold data-[checked]:text-text'
}
const segments = computed(() => [
  { key: 'delimiter', value: options.value.delimiter, items: [{ value: ';', label: ';' }, { value: ',', label: ',' }] },
  { key: 'numberFormat', value: options.value.numberFormat, items: (['comma', 'dot'] as const).map(v => ({ value: v, label: t(`import.numberFormats.${v}`) })) },
  { key: 'sign', value: options.value.sign, items: (['signed', 'inverted'] as const).map(v => ({ value: v, label: t(`import.signs.${v}`) })) }
] as const)
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="flex flex-wrap items-end gap-4">
      <Field v-for="s in segments" :key="s.key" class="flex flex-col gap-1">
        <FieldLabel class="text-muted">
          {{ t(`import.${s.key}`) }}
        </FieldLabel>
        <SegmentedControl :class="seg.root" :value="s.value" @value-change="(v: string | null) => v && set({ [s.key]: v })">
          <SegmentedControlIndicator :class="seg.indicator" />
          <SegmentedControlItem v-for="i in s.items" :key="i.value" :value="i.value" :class="seg.item">
            {{ i.label }}
          </SegmentedControlItem>
        </SegmentedControl>
      </Field>
      <SelectField
        :model-value="options.dateFormat"
        :label="t('import.dateFormat')"
        :items="DATE_FORMATS.map(f => ({ value: f, label: f }))"
        @update:model-value="v => v && set({ dateFormat: v as DateFormat })"
      />
      <Field class="flex flex-col gap-1">
        <FieldLabel class="text-muted">
          {{ t('import.skipRows') }}
        </FieldLabel>
        <NumberInput :value="options.skipRows" :min="0" :max="MAX_SKIP_ROWS" @value-change="(v: number | null) => set({ skipRows: v ?? 0 })">
          <NumberInputGroup class="flex w-28 items-center rounded-md border border-line-strong bg-bg focus-within:ring-2 focus-within:ring-acc">
            <NumberInputDecrement :aria-label="t('import.fewerRows')" class="px-2 text-muted hover:text-text">
              <MinusIcon aria-hidden="true" class="size-3.5" />
            </NumberInputDecrement>
            <NumberInputControl class="num w-full bg-transparent py-1.5 text-center outline-none" />
            <NumberInputIncrement :aria-label="t('import.moreRows')" class="px-2 text-muted hover:text-text">
              <PlusIcon aria-hidden="true" class="size-3.5" />
            </NumberInputIncrement>
          </NumberInputGroup>
        </NumberInput>
      </Field>
      <label class="flex items-center gap-2 pb-1.5">
        <Switch
          :checked="options.hasHeader"
          :class="[ring, 'inline-flex h-5 w-9 items-center rounded-full border border-line-strong bg-raise p-0.5 data-[checked]:bg-acc']"
          @checked-change="(v: boolean) => set({ hasHeader: v })"
        >
          <SwitchThumb class="size-3.5 rounded-full bg-muted transition-transform data-[checked]:translate-x-4 data-[checked]:bg-on-acc" />
        </Switch>
        {{ t('import.hasHeader') }}
      </label>
    </div>

    <div class="flex flex-wrap items-end gap-4">
      <Field class="flex flex-col gap-1">
        <FieldLabel class="text-muted">
          {{ t('import.amountMode') }}
        </FieldLabel>
        <SegmentedControl :class="seg.root" :value="split ? 'split' : 'single'" @value-change="(v: string | null) => v && setSplit(v === 'split')">
          <SegmentedControlIndicator :class="seg.indicator" />
          <SegmentedControlItem v-for="m in ['single', 'split']" :key="m" :value="m" :class="seg.item">
            {{ t(`import.amountModes.${m}`) }}
          </SegmentedControlItem>
        </SegmentedControl>
      </Field>
      <SelectField
        v-for="role in roles"
        :key="role"
        :model-value="String(columnOf(role))"
        :label="t(`import.roles.${role}`)"
        :items="columnItems"
        @update:model-value="v => setColumn(role, v)"
      />
      <SelectField
        :model-value="options.columns.note === undefined ? NO_NOTE : String(options.columns.note)"
        :label="t('import.roles.note')"
        :items="[{ value: NO_NOTE, label: t('import.noNote') }, ...columnItems]"
        @update:model-value="v => setColumn('note', v)"
      />
    </div>

    <div class="overflow-x-auto rounded-lg border border-line bg-panel">
      <table class="w-full border-collapse text-[12px]">
        <caption class="sr-only">
          {{ t('import.sample') }}
        </caption>
        <thead>
          <tr class="text-left text-faint">
            <th v-for="i in columnCount" :key="i" scope="col" class="px-3 py-1.5 align-bottom font-medium whitespace-nowrap">
              <span v-if="roleOf(i - 1)" class="mb-0.5 block w-fit rounded bg-acc-soft px-1.5 text-[11px] text-text">{{ t(`import.roles.${roleOf(i - 1)}`) }}</span>
              {{ columnName(i - 1) }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(r, ri) in sample.rows" :key="ri" class="border-t border-line">
            <td v-for="i in columnCount" :key="i" class="max-w-64 truncate px-3 py-1 whitespace-nowrap">
              {{ r[i - 1] }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
