<script setup lang="ts">
import { formatMoney, type AppLocale } from '#shared/format'

const { t, locale } = useI18n()
const data = useProjectData()
const month = computed(() => data.value.summary.month)
const year = computed(() => data.value.summary.year)
const money = (cents: number) => formatMoney(cents, locale.value as AppLocale)
</script>

<template>
  <section class="rounded-lg border border-line bg-panel md:col-span-2">
    <h2 class="sr-only">
      {{ t('widgets.project-kpis') }}
    </h2>
    <dl class="grid grid-cols-3 divide-x divide-line">
      <div class="px-4 py-3.5">
        <dt class="text-xs text-muted">
          {{ t('projectWidgets.revenueMonth') }}
        </dt>
        <dd class="mt-1.5 text-[22px] font-semibold tracking-tight">
          <MoneyAmount :cents="month.revenueCents" tone="auto" />
        </dd>
      </div>
      <div class="px-4 py-3.5">
        <dt class="text-xs text-muted">
          {{ t('projectWidgets.costMonth') }}
        </dt>
        <dd class="mt-1.5 text-[22px] font-semibold tracking-tight">
          <MoneyAmount :cents="-month.costCents" tone="auto" />
        </dd>
      </div>
      <div class="px-4 py-3.5">
        <dt class="text-xs text-muted">
          {{ t('projectWidgets.marginMonth') }}
        </dt>
        <dd class="mt-1.5 text-[22px] font-semibold tracking-tight">
          <MoneyAmount :cents="month.marginCents" tone="auto" />
        </dd>
      </div>
    </dl>
    <p class="num border-t border-line px-4 py-2 text-xs text-faint">
      {{ t('projectWidgets.yearLine', { year: year.year, revenue: money(year.revenueCents), cost: money(year.costCents), margin: money(year.marginCents) }) }}
    </p>
  </section>
</template>
