<script setup lang="ts">
/** A month's income, spending and net side by side; spending is shown as an outflow. */
const props = defineProps<{ incomeCents: number, spendingCents: number }>()
const { t } = useI18n()
const figures = computed(() => [
  { key: 'reports.income', cents: props.incomeCents },
  { key: 'reports.spending', cents: -props.spendingCents },
  { key: 'reports.net', cents: props.incomeCents - props.spendingCents }
])
</script>

<template>
  <dl class="grid grid-cols-3 divide-x divide-line">
    <div v-for="f in figures" :key="f.key" class="px-4 py-3.5">
      <dt class="text-xs text-muted">
        {{ t(f.key) }}
      </dt>
      <dd class="mt-1.5 text-[22px] font-semibold tracking-tight">
        <MoneyAmount :cents="f.cents" tone="auto" />
      </dd>
    </div>
  </dl>
</template>
