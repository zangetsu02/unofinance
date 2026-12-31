<script setup lang="ts">
import { LandmarkIcon } from '@lucide/vue'
const { t } = useI18n()
const data = usePersonalData()
const accounts = computed(() => data.value.accounts)
const total = computed(() => accounts.value.reduce((sum, a) => sum + a.balanceCents, 0))
</script>

<template>
  <DashboardWidgetCard :title="t('widgets.account-balances')" to="/personal/accounts" :link-label="t('personalWidgets.allAccounts')">
    <EmptyState v-if="!accounts.length" :icon="LandmarkIcon" :title="t('personalWidgets.noAccounts')" />
    <ul v-else class="flex grow flex-col">
      <li v-for="a in accounts" :key="a.id" class="flex items-center gap-2.5 border-t border-line px-4 py-2.5 first:border-t-0">
        <span class="min-w-0 truncate">{{ a.name }}</span>
        <span class="text-meta text-muted">{{ t(`accounts.kinds.${a.kind}`) }}</span>
        <MoneyAmount :cents="a.balanceCents" tone="debt" class="ml-auto" />
      </li>
      <!-- With one account the total repeats its line. -->
      <li v-if="accounts.length > 1" class="mt-auto flex items-center border-t border-line px-4 py-2.5 font-semibold">
        {{ t('personalWidgets.total') }}
        <MoneyAmount :cents="total" tone="debt" class="ml-auto" />
      </li>
    </ul>
  </DashboardWidgetCard>
</template>
