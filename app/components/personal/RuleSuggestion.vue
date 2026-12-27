<script setup lang="ts">
/**
 * Toast offering to turn a manual categorization into a rule. Each new `suggestion` replaces the shown one;
 * its action creates the rule, applies the rules to uncategorized movements and emits `applied`.
 */
import type { Rule } from '#shared/personal-types'

export type RuleDraft = Pick<Rule, 'pattern' | 'direction' | 'categoryId'> & { categoryName: string }

const props = defineProps<{ suggestion: RuleDraft | null }>()
const emit = defineEmits<{ applied: [] }>()
const { t } = useI18n()

// Long enough to read the pattern and decide.
const DURATION_MS = 10_000
const toast = createToaster({ duration: DURATION_MS })
onUnmounted(() => toast.dismiss())

watch(() => props.suggestion, (s) => {
  if (!s) return
  const { categoryName, ...rule } = s
  // A retry after a failed apply must not create the same rule twice.
  let created = false
  toast(t('transactions.ruleTitle', { pattern: rule.pattern, category: categoryName }), {
    id: 'rule-suggestion',
    action: {
      label: t('transactions.createRule'),
      onAction: async () => {
        if (!created) {
          await $fetch('/api/rules', { method: 'POST', body: rule })
          created = true
        }
        await $fetch('/api/rules/apply', { method: 'POST', body: {} })
        emit('applied')
      }
    }
  })
})
</script>

<template>
  <ToastRegion :toaster="toast" :aria-label="t('transactions.notifications')" class="fixed right-4 bottom-4 z-50 flex w-[380px] flex-col gap-2">
    <Toast class="flex items-center gap-3 rounded-lg border border-line-strong bg-panel p-3 text-[13px] text-text shadow-lg">
      <ToastTitle class="grow" />
      <ToastAction v-slot="{ state }" class="shrink-0 rounded-md bg-acc px-2.5 py-1 font-semibold text-on-acc outline-none focus-visible:ring-2 focus-visible:ring-acc focus-visible:ring-offset-2 focus-visible:ring-offset-panel data-pending:opacity-60">
        {{ state.error ? t('transactions.retry') : t('transactions.createRule') }}
      </ToastAction>
    </Toast>
  </ToastRegion>
</template>
