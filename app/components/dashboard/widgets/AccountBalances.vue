<script setup lang="ts">
const { t } = useI18n()
const data = usePersonalData()
const accounts = computed(() => data.value.accounts)
const total = computed(() => accounts.value.reduce((sum, a) => sum + a.balanceCents, 0))
</script>

<template>
  <DashboardWidgetCard :title="t('widgets.account-balances')" to="/personal/accounts" :link-label="t('personalWidgets.allAccounts')">
    <p v-if="!accounts.length" class="px-3.5 py-3 text-muted">
      {{ t('personalWidgets.noAccounts') }}
    </p>
    <ul v-else>
      <li v-for="a in accounts" :key="a.id" class="flex items-center gap-2.5 border-t border-line px-3.5 py-2 first:border-t-0">
        <span class="min-w-0 truncate">{{ a.name }}</span>
        <span class="text-xs text-faint">{{ t(`accounts.kinds.${a.kind}`) }}</span>
        <MoneyAmount :cents="a.balanceCents" tone="auto" class="ml-auto" />
      </li>
      <li class="flex items-center border-t border-line px-3.5 py-2 font-semibold">
        {{ t('personalWidgets.total') }}
        <MoneyAmount :cents="total" tone="auto" class="ml-auto" />
      </li>
    </ul>
  </DashboardWidgetCard>
</template>
