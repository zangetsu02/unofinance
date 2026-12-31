<script setup lang="ts">
/** One movement as a list row: avatar, title, date and note, category and amount. Used where movements are read, not edited. */
import { formatDate, type AppLocale } from '#shared/format'
import { showsCategory, txnTitle } from '#shared/ledger'
import type { Category, Txn } from '#shared/personal-types'

const props = defineProps<{ txn: Txn, category: Category | null }>()
const { locale } = useI18n()
const title = computed(() => txnTitle(props.txn))
const confirmed = computed(() => props.txn.transfer?.status === 'confirmed')
</script>

<template>
  <li class="flex items-center gap-3 border-t border-line px-4 py-2 first:border-t-0">
    <PersonalMerchantAvatar :text="title" :hue="category?.color" />
    <span class="min-w-0 grow">
      <span class="block truncate font-medium" :title="title">{{ title }}</span>
      <span class="block truncate text-meta text-muted">{{ formatDate(txn.bookedOn, locale as AppLocale) }}<template v-if="txn.description.trim() && txn.note"> · {{ txn.note }}</template></span>
    </span>
    <PersonalCategoryBadge v-if="showsCategory(txn)" class="hidden sm:inline-flex" :category="category" />
    <MoneyAmount :cents="txn.amountCents" :tone="confirmed ? 'none' : 'auto'" class="shrink-0 text-right font-medium" />
  </li>
</template>
