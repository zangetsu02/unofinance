<script lang="ts">
import { CircleAlertIcon } from '@lucide/vue'

export type PaymentDraft = { amountCents: number | null, paidOn: string, months: number | null }

/** Same bounds as `paymentInput` on the server; the date's calendar check stays there. */
export function paymentProblems(d: PaymentDraft) {
  return {
    amount: d.amountCents === null,
    paidOn: !/^\d{4}-\d{2}-\d{2}$/.test(d.paidOn),
    months: d.months === null || d.months < 1 || d.months > 120
  }
}
</script>

<script setup lang="ts">
/**
 * Amount, date and covered months of a resource payment, with 1 / 12 / 24 presets for the months.
 * `showErrors` turns on the messages for empty or out-of-range fields (after a submit attempt).
 */
defineProps<{ showErrors: boolean }>()
const draft = defineModel<PaymentDraft>({ required: true })
const { t } = useI18n()
const problems = computed(() => paymentProblems(draft.value))
const monthsText = computed(() => (draft.value.months === null ? '' : String(draft.value.months)))
const setMonths = (v: string) => (draft.value = { ...draft.value, months: /^\d{1,3}$/.test(v.trim()) ? Number(v.trim()) : null })

const ring = 'outline-none focus-visible:ring-2 focus-visible:ring-acc'
const input = `${ring} rounded-md border border-line-strong bg-bg px-2 py-1.5 data-invalid:border-warn`
const error = 'flex items-center gap-1.5 text-warn'
</script>

<template>
  <div class="flex flex-col gap-3">
    <div class="grid grid-cols-2 gap-3">
      <div class="flex flex-col gap-1">
        <MoneyInput :model-value="draft.amountCents" :label="t('resources.amount')" name="amount" @update:model-value="v => (draft = { ...draft, amountCents: v })" />
        <!-- MoneyInput flags text that isn't an amount; an empty one is only wrong here. -->
        <p v-if="showErrors && problems.amount" :class="error">
          <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ t('resources.amountRequired') }}
        </p>
      </div>
      <Field :invalid="(showErrors && problems.paidOn) || undefined" class="flex flex-col gap-1">
        <FieldLabel class="text-muted">
          {{ t('resources.paidOn') }}
        </FieldLabel>
        <Input type="date" :value="draft.paidOn" name="paidOn" :class="input" @value-change="(v: string) => (draft = { ...draft, paidOn: v })" />
        <FieldError v-if="showErrors && problems.paidOn" :match="true" :class="error">
          <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ t('resources.dateRequired') }}
        </FieldError>
      </Field>
    </div>
    <Field :invalid="(showErrors && problems.months) || undefined" class="flex flex-col gap-1">
      <FieldLabel class="text-muted">
        {{ t('resources.months') }}
      </FieldLabel>
      <div class="flex items-center gap-2">
        <Input type="number" inputmode="numeric" min="1" max="120" step="1" :value="monthsText" name="months" :class="[input, 'num w-20']" @value-change="setMonths" />
        <Button
          v-for="n in [1, 12, 24]"
          :key="n"
          :aria-pressed="draft.months === n"
          :class="[ring, 'rounded-md border border-line-strong px-2 py-1 text-muted hover:bg-hover aria-pressed:bg-acc-soft aria-pressed:text-text']"
          @click="draft = { ...draft, months: n }"
        >
          {{ t('resources.monthsCount', n) }}
        </Button>
      </div>
      <FieldError v-if="showErrors && problems.months" :match="true" :class="error">
        <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ t('resources.monthsInvalid') }}
      </FieldError>
    </Field>
  </div>
</template>
