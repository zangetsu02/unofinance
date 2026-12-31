<script setup lang="ts">
import { CheckIcon, ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon } from '@lucide/vue'
import { Select, SelectContent, SelectItem, SelectItemIndicator, SelectLabel, SelectTrigger, SelectValue } from '@ui-sdk/vue/select'
import { formatDate, formatMonth, type AppLocale } from '#shared/format'
import { isReported, txnTitle } from '#shared/ledger'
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

const date = (iso: string) => formatDate(iso, locale.value as AppLocale)
const monthName = computed(() => formatMonth(month.value, locale.value as AppLocale))
const nameOf = (c: Pick<CategorySpending, 'name'>) => c.name || t('reports.uncategorized')
const hueOf = (id: string | null) => (id ? categories.value.find(c => c.id === id)?.color : undefined)
const series = computed(() => trendSeries(trend.value, { income: t('reports.income'), spending: t('reports.spending') }))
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
const th = 'px-3.5 py-1.5 font-medium'
const td = 'px-3.5 py-1.5'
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

      <section>
        <h2 :class="heading">
          {{ t('reports.byCategory') }}
        </h2>
        <p v-if="!report?.categories.length" :class="[panel, 'p-5 text-muted']">
          {{ t('reports.noSpending') }}
        </p>
        <table v-else :class="[panel, 'w-full border-collapse']">
          <thead>
            <tr class="text-left text-meta text-faint">
              <th :class="th">
                {{ t('reports.category') }}
              </th>
              <th :class="[th, 'text-right first-letter:uppercase']">
                {{ monthName }}
              </th>
              <th :class="[th, 'text-right']">
                {{ t('reports.previous') }}
              </th>
              <th :class="[th, 'text-right']">
                {{ t('reports.avg3') }}
              </th>
              <th :class="[th, 'text-right']">
                {{ t('reports.difference') }}
              </th>
            </tr>
          </thead>
          <tbody v-for="c in report.categories" :key="rowKey(c)">
            <tr v-for="(r, i) in [c, ...(open.has(rowKey(c)) ? c.children : [])]" :key="rowKey(r)" :class="['border-t border-line', i && 'text-muted']">
              <td :class="[td, i && 'pl-10']">
                <Button v-if="!i" :class="[ring, 'flex items-center gap-1.5 rounded text-left hover:text-text']" :aria-expanded="open.has(rowKey(c))" @click="toggle(c)">
                  <ChevronRightIcon aria-hidden="true" :class="['size-3.5 text-muted transition-transform', open.has(rowKey(c)) && 'rotate-90']" />
                  <span v-if="hueOf(c.categoryId)" aria-hidden="true" :data-hue="hueOf(c.categoryId)" class="size-2.5 rounded-sm bg-(--hue-fg)" />
                  {{ nameOf(c) }}
                </Button>
                <template v-else>
                  {{ r.name }}
                </template>
              </td>
              <td :class="[td, 'text-right', !i && 'font-semibold']">
                <MoneyAmount :cents="r.spendingCents" />
              </td>
              <td :class="[td, 'text-right text-muted']">
                <MoneyAmount :cents="r.previousCents" />
              </td>
              <td :class="[td, 'text-right text-muted']">
                <MoneyAmount :cents="r.avg3Cents" />
              </td>
              <td :class="[td, 'num text-right']">
                <span v-if="r.spendingCents > r.previousCents">{{ t('reports.plus') }}</span><MoneyAmount :cents="r.spendingCents - r.previousCents" />
              </td>
            </tr>
            <tr v-if="open.has(rowKey(c))" class="border-t border-line bg-raise">
                <td colspan="5" class="py-1.5 pr-3.5 pl-10">
                  <p v-if="movements[cacheKey(c)] === 'error'" role="alert" class="text-warn">
                    {{ t('reports.movementsFailed') }}
                  </p>
                  <p v-else-if="!movements[cacheKey(c)]" class="text-muted">
                    {{ t('reports.loading') }}
                  </p>
                  <ul v-else :aria-label="t('reports.movementsOf', { name: nameOf(c) })">
                    <li v-for="x in movements[cacheKey(c)] as Txn[]" :key="x.id" class="flex items-center gap-3 py-0.5">
                      <span class="num w-20 shrink-0 text-muted">{{ date(x.bookedOn) }}</span>
                      <span class="min-w-0 flex-1 truncate" :title="txnTitle(x)">{{ txnTitle(x) }}</span>
                      <MoneyAmount :cents="x.amountCents" tone="auto" />
                    </li>
                  </ul>
                </td>
              </tr>
          </tbody>
        </table>
      </section>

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
        <ChartsColumnChart :series="series" :caption="t('widgets.trend-6m')" />
      </section>

      <section>
        <h2 :class="heading">
          {{ t('reports.top') }}
        </h2>
        <p v-if="!top.length" :class="[panel, 'p-5 text-muted']">
          {{ t('reports.noTop') }}
        </p>
        <table v-else :class="[panel, 'w-full border-collapse']">
          <thead>
            <tr class="text-left text-meta text-faint">
              <th :class="[th, 'w-px']">
                {{ t('reports.date') }}
              </th>
              <th :class="th">
                {{ t('reports.description') }}
              </th>
              <th :class="[th, 'text-right']">
                {{ t('reports.amount') }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="x in top" :key="x.id" class="border-t border-line">
              <td :class="[td, 'num whitespace-nowrap text-muted']">
                {{ date(x.bookedOn) }}
              </td>
              <td :class="[td, 'max-w-0 truncate']" :title="txnTitle(x)">
                {{ txnTitle(x) }}
              </td>
              <td :class="[td, 'text-right']">
                <MoneyAmount :cents="x.amountCents" tone="auto" />
              </td>
            </tr>
          </tbody>
        </table>
      </section>
    </div>
  </div>
</template>
