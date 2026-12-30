<script setup lang="ts">
import { formatMoney, type AppLocale } from '#shared/format'

const { t, locale } = useI18n()
const data = useProjectData()
const month = computed(() => data.value.summary.month)
const year = computed(() => data.value.summary.year)
const money = (cents: number) => formatMoney(cents, locale.value as AppLocale)
</script>

<template>
  <section class="card md:col-span-2">
    <h2 class="sr-only">
      {{ t('widgets.project-kpis') }}
    </h2>
    <dl class="grid divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
      <div class="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 px-4 py-3 sm:block sm:px-5 sm:py-4">
        <dt class="text-muted">
          {{ t('projectWidgets.revenueMonth') }}
        </dt>
        <dd class="mt-1 text-xl font-semibold tracking-tight sm:text-[28px] sm:leading-9">
          <MoneyAmount :cents="month.revenueCents" tone="auto" />
        </dd>
      </div>
      <div class="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 px-4 py-3 sm:block sm:px-5 sm:py-4">
        <dt class="text-muted">
          {{ t('projectWidgets.costMonth') }}
        </dt>
        <dd class="mt-1 text-xl font-semibold tracking-tight sm:text-[28px] sm:leading-9">
          <MoneyAmount :cents="-month.costCents" tone="auto" />
        </dd>
      </div>
      <div class="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 px-4 py-3 sm:block sm:px-5 sm:py-4">
        <dt class="text-muted">
          {{ t('projectWidgets.marginMonth') }}
        </dt>
        <dd class="mt-1 text-xl font-semibold tracking-tight sm:text-[28px] sm:leading-9">
          <MoneyAmount :cents="month.marginCents" tone="auto" />
        </dd>
      </div>
    </dl>
    <p class="num border-t border-line px-4 py-2.5 text-meta text-muted">
      {{ t('projectWidgets.yearLine', { year: year.year, revenue: money(year.revenueCents), cost: money(year.costCents), margin: money(year.marginCents) }) }}
    </p>
  </section>
</template>
