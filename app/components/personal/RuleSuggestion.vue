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
  <ToastRegion :toaster="toast" :aria-label="t('transactions.notifications')" class="fixed right-4 bottom-[calc(var(--tab-bar-h)+1rem)] left-4 z-50 flex flex-col gap-2 sm:left-auto sm:w-95">
    <Toast class="flex items-center gap-3 rounded-lg border border-line-strong bg-panel p-3 text-sm text-text shadow-lg">
      <ToastTitle class="grow" />
      <ToastAction v-slot="{ state }" class="btn-primary shrink-0">
        {{ state.error ? t('transactions.retry') : t('transactions.createRule') }}
      </ToastAction>
    </Toast>
  </ToastRegion>
</template>
