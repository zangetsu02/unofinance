<script setup lang="ts">
import { CheckIcon, ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon } from '@lucide/vue'
import { Select, SelectContent, SelectItem, SelectItemIndicator, SelectLabel, SelectTrigger, SelectValue } from '@ui-sdk/vue/select'
import { formatMoney, formatMonth, type AppLocale } from '#shared/format'
import { isReported } from '#shared/ledger'
import { MONTH_PATTERN, addMonths, monthOf } from '#shared/project-math'
import type { Category, CategorySpending, MonthReport, TrendPoint, Txn } from '#shared/personal-types'
import { trendSeries } from '~/utils/charts'


useLastContext().value = '/personal'
const { t, locale } = useI18n()
useHead({ title: () => `${t('personalNav.reports')} · ${t('common.personalFinance')} · UnoFinance` })
const route = useRoute()
const today = useToday()

// The month lives in the query string, so a report can be reloaded and shared.
const month = computed(() => {
  const q = route.query.month
  return typeof q === 'string' && MONTH_PATTERN.test(q) ? q : monthOf(today.value)
})
const shift = (n: number) => navigateTo({ query: { ...route.query, month: monthOf(addMonths(`${month.value}-01`, n)) } }, { replace: true })

const trendCategory = ref<string | null>('')
// addMonths clamps the day, so `-31` becomes the month's last day.
const range = computed(() => ({ from: `${month.value}-01`, to: addMonths(`${month.value}-31`, 0) }))
const [{ data: report }, { data: trend }, { data: top }, { data: categories }] = await Promise.all([
  useFetch<MonthReport>('/api/reports/month', { query: { month } }),
  useFetch<TrendPoint[]>('/api/reports/trend', { query: { month, categoryId: computed(() => trendCategory.value || undefined) }, default: () => [] }),
  useFetch<Txn[]>('/api/reports/top', { query: range, default: () => [] }),
  useFetch<Category[]>('/api/categories', { default: () => [] })
])

const monthName = computed(() => formatMonth(month.value, locale.value as AppLocale))
const nameOf = (c: Pick<CategorySpending, 'name'>) => c.name || t('reports.uncategorized')
const categoryOf = (id: string | null) => (id ? categories.value.find(c => c.id === id) ?? null : null)
const hueOf = (id: string | null) => categoryOf(id)?.color ?? 'slate'
const money = (cents: number) => formatMoney(cents, locale.value as AppLocale)
const share = (cents: number) => (report.value?.spendingCents ? Math.max(0, cents / report.value.spendingCents) : 0)
const percent = (cents: number) => new Intl.NumberFormat(locale.value, { style: 'percent', maximumFractionDigits: 0 }).format(share(cents))
// Against the 3 months before, only when there were any: with no history a difference says nothing.
function versusAverage(c: CategorySpending) {
  if (!c.avg3Cents || c.spendingCents === c.avg3Cents) return ''
  const diff = c.spendingCents - c.avg3Cents
  return t(diff > 0 ? 'reports.aboveAverage' : 'reports.belowAverage', { amount: money(Math.abs(diff)) })
}
// Months before the first movement are empty, not zero: the chart starts where the data does.
const trendShown = computed(() => trend.value.slice(Math.max(0, trend.value.findIndex(p => p.incomeCents || p.spendingCents))))
const series = computed(() => trendSeries(trendShown.value, { income: t('reports.income'), spending: t('reports.spending') }))
// Parents first, each followed by its children.
const trendItems = computed(() => [
  { value: '', label: t('reports.allCategories') },
  ...categories.value.filter(c => c.parentId === null).flatMap(p => [
    { value: p.id, label: p.name },
    ...categories.value.filter(c => c.parentId === p.id).map(c => ({ value: c.id, label: `${p.name} › ${c.name}` }))
  ])
])

// Expanded rows show the category's subcategories and its movements, fetched once per month and category.
const open = ref(new Set<string>())
const movements = ref<Record<string, Txn[] | 'error'>>({})
watch(month, () => open.value.clear())
const rowKey = (c: CategorySpending) => c.categoryId ?? 'none'
const cacheKey = (c: CategorySpending) => `${month.value}:${rowKey(c)}`
async function toggle(c: CategorySpending) {
  const key = rowKey(c)
  if (open.value.delete(key)) return
  open.value.add(key)
  const cache = cacheKey(c)
  if (movements.value[cache]) return
  const query = c.categoryId ? { month: month.value, categoryId: c.categoryId } : { month: month.value, uncategorized: '1' }
  try {
    const list = await $fetch<Txn[]>('/api/transactions', { query })
    // The rows the report counted: no confirmed transfers, and only outflows when uncategorized (inflows are income).
    movements.value[cache] = list.filter(x => isReported(x) && (c.categoryId !== null || x.amountCents < 0))
  } catch {
    movements.value[cache] = 'error'
  }
}

const ring = 'outline-none focus-visible:ring-2 focus-visible:ring-acc'
const iconBtn = `${ring} grid size-7 place-items-center rounded-md text-muted hover:bg-hover hover:text-text`
const panel = 'overflow-hidden card'
const heading = 'mb-3 text-section text-text'
</script>

<template>
  <div>
    <AppHeader :page="t('personalNav.reports')">
      <div class="ml-auto flex items-center gap-1">
        <Button :class="iconBtn" :aria-label="t('reports.previousMonth')" :title="t('reports.previousMonth')" @click="shift(-1)">
          <ChevronLeftIcon aria-hidden="true" class="size-4" />
        </Button>
        <span class="num min-w-32 text-center font-semibold first-letter:uppercase" aria-live="polite">{{ monthName }}</span>
        <Button :class="iconBtn" :aria-label="t('reports.nextMonth')" :title="t('reports.nextMonth')" @click="shift(1)">
          <ChevronRightIcon aria-hidden="true" class="size-4" />
        </Button>
      </div>
    </AppHeader>

    <div class="flex flex-col gap-6 p-5">
      <PersonalInOutFigures v-if="report" :income-cents="report.incomeCents" :spending-cents="report.spendingCents" class="card" />

      <div class="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
        <section>
          <h2 :class="heading">
            {{ t('reports.byCategory') }}
          </h2>
          <p v-if="!report?.categories.length" :class="[panel, 'p-5 text-muted']">
            {{ t('reports.noSpending') }}
          </p>
          <ul v-else :class="panel">
            <li v-for="c in report.categories" :key="rowKey(c)" class="border-t border-line first:border-t-0">
              <Button :class="[ring, 'flex w-full flex-col gap-1 px-4 py-2.5 text-left hover:bg-hover']" :aria-expanded="open.has(rowKey(c))" @click="toggle(c)">
                <span class="flex w-full items-center gap-2">
                  <ChevronRightIcon aria-hidden="true" :class="['size-3.5 shrink-0 text-muted transition-transform', open.has(rowKey(c)) && 'rotate-90']" />
                  <span class="truncate font-medium">{{ nameOf(c) }}</span>
                  <MoneyAmount :cents="c.spendingCents" class="ml-auto font-semibold" />
                </span>
                <span class="flex w-full items-center gap-3 pl-5.5">
                  <span aria-hidden="true" class="h-1.5 grow overflow-hidden rounded-full bg-raise">
                    <span :data-hue="hueOf(c.categoryId)" class="block h-full rounded-full bg-(--hue-fg)" :style="{ width: `${Math.min(100, share(c.spendingCents) * 100)}%` }" />
                  </span>
                  <span class="num w-24 shrink-0 text-right text-meta text-muted">{{ t('reports.shareOfSpending', { share: percent(c.spendingCents) }) }}</span>
                </span>
                <span v-if="versusAverage(c)" class="pl-5.5 text-meta text-muted">{{ versusAverage(c) }}</span>
              </Button>
              <div v-if="open.has(rowKey(c))" class="border-t border-line bg-raise">
                <ul v-if="c.children.length" :aria-label="t('reports.subcategoriesOf', { name: nameOf(c) })" class="px-4 py-2">
                  <li v-for="k in c.children" :key="rowKey(k)" class="flex items-baseline gap-3 py-0.5 pl-5.5">
                    <span class="truncate">{{ k.name }}</span>
                    <span class="text-meta text-muted">{{ percent(k.spendingCents) }}</span>
                    <MoneyAmount :cents="k.spendingCents" class="ml-auto" />
                  </li>
                </ul>
                <p v-if="movements[cacheKey(c)] === 'error'" role="alert" class="px-4 py-2 text-warn">
                  {{ t('reports.movementsFailed') }}
                </p>
                <p v-else-if="!movements[cacheKey(c)]" class="px-4 py-2 text-muted">
                  {{ t('reports.loading') }}
                </p>
                <ul v-else :aria-label="t('reports.movementsOf', { name: nameOf(c) })" :class="{ 'border-t border-line': c.children.length }">
                  <PersonalMovementRow v-for="x in movements[cacheKey(c)] as Txn[]" :key="x.id" :txn="x" :category="categoryOf(x.categoryId)" />
                </ul>
              </div>
            </li>
          </ul>
        </section>

        <section>
          <h2 :class="heading">
            {{ t('reports.top') }}
          </h2>
          <p v-if="!top.length" :class="[panel, 'p-5 text-muted']">
            {{ t('reports.noTop') }}
          </p>
          <ul v-else :class="panel" :aria-label="t('reports.top')">
            <PersonalMovementRow v-for="x in top" :key="x.id" :txn="x" :category="categoryOf(x.categoryId)" />
          </ul>
        </section>
      </div>

      <section :class="panel">
        <div class="flex items-center gap-2 border-b border-line px-3.5 py-2">
          <h2 class="text-section text-text">
            {{ t('widgets.trend-6m') }}
          </h2>
          <Select v-model:value="trendCategory" :items="trendItems">
            <SelectLabel class="ml-auto text-meta text-faint">
              {{ t('reports.category') }}
            </SelectLabel>
            <SelectTrigger :class="[ring, 'flex min-w-44 items-center justify-between gap-2 rounded-md border border-line-strong bg-panel px-2 py-0.5 hover:bg-hover']">
              <SelectValue class="truncate" />
              <ChevronDownIcon aria-hidden="true" class="size-3.5 text-muted" />
            </SelectTrigger>
            <SelectContent class="max-h-(--available-height) min-w-(--anchor-width) overflow-y-auto rounded-md border border-line-strong bg-panel p-1 text-sm text-text shadow-lg">
              <SelectItem v-for="i in trendItems" :key="i.value" :value="i.value" class="flex cursor-default items-center justify-between gap-3 rounded px-2 py-1 data-highlighted:bg-hover">
                {{ i.label }}
                <SelectItemIndicator><CheckIcon aria-hidden="true" class="size-3.5" /></SelectItemIndicator>
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
        <ChartsColumnChart v-if="trendShown.length > 1" :series="series" :caption="t('widgets.trend-6m')" />
        <p v-else class="p-5 text-muted">
          {{ t('reports.trendSoon') }}
        </p>
      </section>
    </div>
  </div>
</template>
