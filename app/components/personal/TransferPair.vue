<script setup lang="ts">
/** The two movements of a transfer, outflow then inflow, each with its account, description, date and amount. */
import { ArrowRightIcon } from '@lucide/vue'
import { formatDate, type AppLocale } from '#shared/format'
import type { Txn } from '#shared/personal-types'
import { txnTitle } from '#shared/ledger'

const props = defineProps<{ from: Txn, to: Txn, fromAccount: string, toAccount: string }>()
const { t, locale } = useI18n()
const sides = computed(() => [{ txn: props.from, account: props.fromAccount }, { txn: props.to, account: props.toAccount }])
</script>

<template>
  <span class="flex min-w-0 grow items-center gap-3">
    <template v-for="(s, i) in sides" :key="s.txn.id">
      <span v-if="i" class="shrink-0 text-faint">
        <ArrowRightIcon aria-hidden="true" class="size-4" /><span class="sr-only">{{ t('transfers.to') }}</span>
      </span>
      <span class="flex min-w-0 basis-0 grow flex-col">
        <span class="flex items-baseline gap-2">
          <span class="truncate font-medium">{{ s.account }}</span>
          <MoneyAmount :cents="s.txn.amountCents" tone="auto" class="ml-auto" />
        </span>
        <span class="flex items-baseline gap-2 text-muted">
          <span class="truncate" :title="txnTitle(s.txn)">{{ txnTitle(s.txn) }}</span>
          <span class="num ml-auto whitespace-nowrap">{{ formatDate(s.txn.bookedOn, locale as AppLocale) }}</span>
        </span>
      </span>
    </template>
  </span>
</template>
