<script setup lang="ts">
/**
 * An amount for display: `formatMoney` in the current locale, tabular figures, the cents part in `muted`.
 *
 * - `cents` (required): integer cents.
 * - `tone`: `'none'` (default) keeps the text colour; `'auto'` uses `pos` above zero, `neg` below, text colour at zero;
 *   `'debt'` marks only what is below zero, for balances, where a positive figure is the normal case.
 * - `size`: `'body'` (default) or `'lead'`, the page's headline figure: the cents shrink so the euros read first.
 *
 * Renders an inline `<span>`; right-align it in its cell (`text-right` / `num` on the cell).
 *
 * @example <MoneyAmount :cents="summary.month.margin" tone="auto" />
 */
import { formatMoney, type AppLocale } from '#shared/format'

const props = withDefaults(defineProps<{ cents: number, tone?: 'auto' | 'debt' | 'none', size?: 'body' | 'lead' }>(), { tone: 'none', size: 'body' })
const { locale } = useI18n()

// [before, ',56', after]: the last separator and two digits are the cents in every locale formatMoney supports.
const parts = computed(() => {
  const s = formatMoney(props.cents, locale.value as AppLocale)
  const i = s.search(/[.,]\d{2}\D*$/)
  return [s.slice(0, i), s.slice(i, i + 3), s.slice(i + 3)]
})
const color = computed(() => (props.tone === 'auto' && props.cents > 0 ? 'text-pos' : props.tone !== 'none' && props.cents < 0 ? 'text-neg' : undefined))
</script>

<template>
  <span :class="['num', color, size === 'lead' && 'text-lead']">{{ parts[0] }}<span :class="['text-muted', size === 'lead' && 'text-[0.55em] tracking-normal']">{{ parts[1] }}</span>{{ parts[2] }}</span>
</template>
