<script setup lang="ts">
/**
 * Euro amount field. Renders its own ui-sdk `Field` (label, input, error), so don't wrap it in another `Field`.
 *
 * - `v-model`: integer cents, or `null` while the text is empty or isn't an amount (see `parseMoney`).
 * - `label` (required): the visible label.
 * - Other attributes (`name`, `required`, `placeholder`, `disabled`, `autofocus`, …) go to the `<input>`.
 * - On blur a valid amount is rewritten with `formatMoney` in the current locale; invalid text stays as typed,
 *   with `aria-invalid` and a warn message.
 *
 * @example <MoneyInput v-model="form.monthlyFee" :label="t('clients.monthlyFee')" name="monthlyFee" />
 */
import { CircleAlertIcon } from '@lucide/vue'
import { formatMoney, parseMoney, type AppLocale } from '#shared/format'

defineOptions({ inheritAttrs: false })
defineProps<{ label: string }>()
const model = defineModel<number | null>({ required: true })

const { t, locale } = useI18n()
const format = (cents: number | null) => (cents === null ? '' : formatMoney(cents, locale.value as AppLocale))
const text = ref(format(model.value))
const invalid = computed(() => text.value.trim() !== '' && parseMoney(text.value) === null)

function onInput(value: string) {
  text.value = value
  model.value = parseMoney(value)
}
function reformat() {
  if (!invalid.value) text.value = format(model.value)
}
// A value set from outside (reset, prefill) replaces the text; our own emits already match it.
watch(model, v => v !== parseMoney(text.value) && (text.value = format(v)))
watch(locale, reformat)

const ring = 'outline-none focus-visible:ring-2 focus-visible:ring-acc'
</script>

<template>
  <Field :invalid="invalid || undefined" class="flex flex-col gap-1">
    <FieldLabel class="text-muted">
      {{ label }}
    </FieldLabel>
    <Input
      :value="text"
      inputmode="decimal"
      autocomplete="off"
      v-bind="$attrs"
      :class="[ring, 'num rounded-md border border-line-strong bg-bg px-2 py-1.5 data-invalid:border-warn']"
      @value-change="onInput"
      @blur="reformat"
    />
    <FieldError v-if="invalid" :match="true" class="flex items-center gap-1.5 text-warn">
      <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ t('money.invalid') }}
    </FieldError>
  </Field>
</template>
