<script setup lang="ts">
/** A month's income, spending and what was saved side by side; spending is shown as an outflow, savings carry the share of income kept. */
const props = defineProps<{ incomeCents: number, spendingCents: number }>()
const { t, locale } = useI18n()
const net = computed(() => props.incomeCents - props.spendingCents)
const figures = computed(() => [
  { key: 'reports.income', cents: props.incomeCents },
  { key: 'reports.spending', cents: -props.spendingCents },
  { key: net.value < 0 ? 'reports.netOver' : 'reports.net', cents: net.value }
])
const savedShare = computed(() => props.incomeCents > 0 && net.value > 0
  ? new Intl.NumberFormat(locale.value, { style: 'percent', maximumFractionDigits: 0 }).format(net.value / props.incomeCents)
  : null)
</script>

<template>
  <!-- Laid out by the room the card has, not the window: it sits in a full-width strip or beside the available figure. -->
  <div class="@container">
    <dl class="grid divide-y divide-line @xl:grid-cols-3 @xl:divide-x @xl:divide-y-0">
      <div v-for="f in figures" :key="f.key" class="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 px-4 py-3 @xl:block @xl:px-5 @xl:py-4">
        <dt class="text-muted">
          {{ t(f.key) }}
        </dt>
        <dd class="mt-1 text-card-lead @xl:text-figure">
          <MoneyAmount :cents="f.cents" tone="auto" />
        </dd>
        <dd v-if="f.key !== 'reports.income' && f.key !== 'reports.spending' && savedShare" class="mt-0.5 w-full text-right text-meta text-muted @xl:text-left">
          {{ t('reports.savedShare', { share: savedShare }) }}
        </dd>
      </div>
    </dl>
  </div>
</template>
