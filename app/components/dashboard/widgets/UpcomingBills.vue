<script setup lang="ts">
import { ReceiptTextIcon } from '@lucide/vue'
import { billDueOn } from '#shared/bills'
import { formatDate, formatMoney, type AppLocale } from '#shared/format'
import { monthOf } from '#shared/project-math'

const { t, locale } = useI18n()
const data = usePersonalData()
const bills = computed(() => data.value.bills)
// Overdue first, then what is still due this month; paid ones are done.
const rows = computed(() => [
  ...bills.value.overdue.map(bill => ({ bill, overdue: true })),
  ...bills.value.thisMonth.filter(r => r.status === 'due').map(r => ({ bill: r.bill, overdue: false }))
])
const dueOn = (dueDay: number) => formatDate(billDueOn({ dueDay }, monthOf(data.value.today)), locale.value as AppLocale)
const money = (cents: number) => formatMoney(cents, locale.value as AppLocale)
</script>

<template>
  <DashboardWidgetCard :title="t('widgets.upcoming-bills')" to="/personal/bills" :link-label="t('personalWidgets.allBills')">
    <EmptyState v-if="!rows.length" :icon="ReceiptTextIcon" :title="t('personalWidgets.noBills')" :text="t('personalWidgets.noBillsHint')" />
    <ul v-else>
      <li v-for="r in rows" :key="r.bill.id" class="flex items-center gap-2.5 border-t border-line px-4 py-2.5 first:border-t-0">
        <span class="min-w-0 flex-1 truncate">{{ r.bill.name }}</span>
        <span v-if="r.overdue" class="rounded-full border border-warn/40 bg-warn/10 px-2 py-0.5 text-meta font-medium text-warn">{{ t('personalWidgets.overdue') }}</span>
        <span class="num text-muted">{{ dueOn(r.bill.dueDay) }}</span>
        <MoneyAmount :cents="r.bill.kind === 'income' ? r.bill.amountCents : -r.bill.amountCents" tone="auto" class="w-24 text-right" />
      </li>
    </ul>
    <p v-if="bills.subscriptionsMonthlyCents" class="num border-t border-line px-4 py-2.5 text-meta text-muted">
      {{ t('personalWidgets.subscriptions', { monthly: money(bills.subscriptionsMonthlyCents), yearly: money(bills.subscriptionsYearlyCents) }) }}
    </p>
  </DashboardWidgetCard>
</template>
