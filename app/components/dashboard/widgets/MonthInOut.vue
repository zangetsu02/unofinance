<script setup lang="ts">
import { formatMonth, type AppLocale } from '#shared/format'

const { t, locale } = useI18n()
const data = usePersonalData()
const month = computed(() => data.value.month)
</script>

<template>
  <section class="rounded-lg border border-line bg-panel md:col-span-2">
    <h2 class="sr-only">
      {{ t('widgets.month-in-out') }}
    </h2>
    <PersonalInOutFigures :income-cents="month.incomeCents" :spending-cents="month.spendingCents" />
    <p class="flex border-t border-line px-4 py-2 text-xs text-faint">
      {{ formatMonth(month.month, locale as AppLocale) }}
      <NuxtLink to="/personal/reports" class="ml-auto rounded outline-none hover:text-text focus-visible:ring-2 focus-visible:ring-acc">
        {{ t('personalWidgets.openReports') }}
      </NuxtLink>
    </p>
  </section>
</template>
