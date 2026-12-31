<script setup lang="ts">
import { PiggyBankIcon } from '@lucide/vue'
const { t, locale } = useI18n()
const data = usePersonalData()
const jars = computed(() => data.value.jars)
const accountName = (id: string) => data.value.accounts.find(a => a.id === id)?.name ?? ''
</script>

<template>
  <DashboardWidgetCard :title="t('widgets.savings-jars')" to="/personal/accounts" :link-label="t('personalWidgets.allAccounts')">
    <EmptyState v-if="!jars.length" :icon="PiggyBankIcon" :title="t('personalWidgets.noJars')" :text="t('personalWidgets.noJarsHint')" />
    <ul v-else>
      <li v-for="j in jars" :key="j.id" class="flex flex-col gap-1.5 border-t border-line px-4 py-2.5 first:border-t-0">
        <div class="flex items-baseline gap-2">
          <span class="truncate">{{ j.name }}</span>
          <span class="truncate text-meta text-muted">{{ accountName(j.accountId) }}</span>
          <MoneyAmount :cents="j.balanceCents" class="ml-auto" />
          <span v-if="j.targetCents" class="text-muted">{{ t('jars.of') }} <MoneyAmount :cents="j.targetCents" /></span>
        </div>
        <Meter v-if="j.targetCents" :value="j.balanceCents" :max="j.targetCents" :locale="locale" :aria-label="t('jars.progressLabel', { name: j.name })" class="flex items-center gap-2">
          <MeterTrack class="h-1.5 grow overflow-hidden rounded-full bg-raise">
            <MeterIndicator class="h-full rounded-full bg-acc" />
          </MeterTrack>
          <MeterValue class="num w-10 text-right text-meta text-muted" />
        </Meter>
      </li>
    </ul>
  </DashboardWidgetCard>
</template>
