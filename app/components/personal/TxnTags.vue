<script setup lang="ts">
/**
 * What a movement is tagged with in the movements list: a confirmed transfer's kind, or its category (a button that
 * emits `categorize`) plus a pending-transfer chip.
 */
import { showsCategory, txnTitle } from '#shared/ledger'
import type { Category, Txn } from '#shared/personal-types'

defineProps<{ txn: Txn, category: Category | null, label?: string }>()
const emit = defineEmits<{ categorize: [] }>()
const { t } = useI18n()
const badge = 'inline-flex items-center rounded-full border px-2 py-0.5 text-meta font-medium whitespace-nowrap'
</script>

<template>
  <span class="inline-flex flex-wrap items-center gap-1.5">
    <span v-if="txn.transfer?.status === 'confirmed'" :class="[badge, 'border-line-strong text-muted']">{{ t(`transactions.transferKinds.${txn.transfer.kind}`) }}</span>
    <template v-else>
      <button
        v-if="showsCategory(txn)"
        type="button"
        class="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-acc"
        :aria-label="t('transactions.changeCategory', { description: txnTitle(txn) })"
        @click="emit('categorize')"
      >
        <PersonalCategoryBadge :category="category" :label="label" />
      </button>
      <span v-if="txn.transfer" :class="[badge, 'border-warn/40 bg-warn/10 text-warn']">
        {{ t('transactions.pending', { kind: t(`transactions.transferKinds.${txn.transfer.kind}`) }) }}
      </span>
    </template>
  </span>
</template>
