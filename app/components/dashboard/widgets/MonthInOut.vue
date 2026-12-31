<script setup lang="ts">
import { formatMonth, type AppLocale } from '#shared/format'
import { ArrowRightIcon } from '@lucide/vue'

const { t, locale } = useI18n()
const data = usePersonalData()
const month = computed(() => data.value.month)
// What can be spent: balances minus what the jars set aside.
const available = computed(() => data.value.accounts.reduce((sum, a) => sum + a.availableCents, 0))
</script>

<template>
  <section class="card @container">
    <h2 class="sr-only">
      {{ t('widgets.month-in-out') }}
    </h2>
    <div class="grid h-full @3xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <div class="flex flex-col justify-center border-b border-line px-5 py-5 @3xl:border-r @3xl:border-b-0">
        <span class="text-muted">{{ t('personalWidgets.available') }}</span>
        <MoneyAmount :cents="available" size="lead" class="mt-1 text-left" />
        <span class="mt-1 text-meta text-muted">{{ t('personalWidgets.availableHint', data.accounts.length) }}</span>
      </div>
      <div class="flex flex-col">
        <PersonalInOutFigures :income-cents="month.incomeCents" :spending-cents="month.spendingCents" class="grow" />
        <p class="flex items-center border-t border-line px-5 py-2.5 text-meta text-muted">
          <span class="capitalize">{{ formatMonth(month.month, locale as AppLocale) }}</span>
          <NuxtLink to="/personal/reports" class="ml-auto inline-flex items-center gap-1 rounded outline-none hover:text-text focus-visible:ring-2 focus-visible:ring-acc">
            {{ t('personalWidgets.openReports') }}<ArrowRightIcon aria-hidden="true" class="size-3.5" />
          </NuxtLink>
        </p>
      </div>
    </div>
  </section>
</template>
