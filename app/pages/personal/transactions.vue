<script setup lang="ts">
import { CheckIcon, ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, CircleAlertIcon, CircleCheckIcon, ListIcon, PencilIcon, PlusIcon, SearchXIcon, TagIcon, UploadIcon, XIcon } from '@lucide/vue'
import { MONTH_PATTERN, addMonths, monthOf } from '#shared/project-math'
import { formatDate, formatMonth, type AppLocale } from '#shared/format'
import { categoryLabels, merchantKey, txnTitle } from '#shared/ledger'
import type { Account, Category, Txn } from '#shared/personal-types'
import type { RuleDraft } from '~/components/personal/RuleSuggestion.vue'

useLastContext().value = '/personal'
const { t, locale } = useI18n()
const route = useRoute()
useHead({ title: () => `${t(route.query.uncategorized ? 'nav.needsReview' : 'personalNav.transactions')} · ${t('common.personalFinance')} · UnoFinance` })
const today = useToday()

// Filters live in the query string, with the list endpoint's own names, so a link (from an account) lands filtered.
const param = (k: string) => (typeof route.query[k] === 'string' && route.query[k]) || undefined
const query = computed(() => ({
  month: MONTH_PATTERN.test(param('month') ?? '') ? param('month')! : monthOf(today.value),
  accountId: param('accountId'),
  categoryId: param('categoryId'),
  uncategorized: param('uncategorized'),
  q: param('q')
}))
const setFilter = (patch: Partial<typeof query.value>) => navigateTo({ query: { ...query.value, ...patch } }, { replace: true })

const { data: txns, refresh, error } = await useFetch<Txn[]>('/api/transactions', { query, default: () => [] })
const { data: accounts } = await useFetch<Account[]>('/api/accounts', { key: 'accounts', default: () => [] })
const { data: categories } = await useFetch<Category[]>('/api/categories', { key: 'categories', default: () => [] })

const accountName = computed(() => new Map(accounts.value.map(a => [a.id, a.name])))
const categoryLabel = computed(() => categoryLabels(categories.value))
const categoryById = computed(() => new Map(categories.value.map(c => [c.id, c])))
const reviewing = computed(() => !!query.value.uncategorized)
// Narrowed beyond the month: an empty list then means no match, not no movements.
const filtered = computed(() => !!(query.value.accountId || query.value.categoryId || query.value.q))

const ALL = 'all'
const UNCATEGORIZED = 'none'
const accountItems = computed(() => [{ value: ALL, label: t('transactions.allAccounts') }, ...accounts.value.map(a => ({ value: a.id, label: a.name }))])
const categoryItems = computed(() => [
  { value: ALL, label: t('transactions.allCategories') },
  { value: UNCATEGORIZED, label: t('transactions.uncategorized') },
  ...categorySelectItems(categories.value)
])
const categoryFilter = computed(() => query.value.uncategorized ? UNCATEGORIZED : query.value.categoryId ?? ALL)
const filterCategory = (v: string) => setFilter({ categoryId: v === ALL || v === UNCATEGORIZED ? undefined : v, uncategorized: v === UNCATEGORIZED ? '1' : undefined })
const shiftMonth = (n: number) => setFilter({ month: monthOf(addMonths(`${query.value.month}-01`, n)) })
const monthLabel = computed(() => formatMonth(query.value.month, locale.value as AppLocale))

// The server sorts newest first, so grouping keeps the list order the shortcuts walk.
const days = computed(() => {
  const groups = new Map<string, { txn: Txn, index: number }[]>()
  txns.value.forEach((txn, index) => groups.set(txn.bookedOn, [...(groups.get(txn.bookedOn) ?? []), { txn, index }]))
  return [...groups].map(([date, rows]) => ({ date, rows, totalCents: rows.reduce((s, r) => s + r.txn.amountCents, 0) }))
})
const date = (iso: string) => formatDate(iso, locale.value as AppLocale, 'long')
const isConfirmedTransfer = (x: Txn) => x.transfer?.status === 'confirmed'
// The strip sums what the list shows; confirmed transfers move money between accounts and are neither.
const totals = computed(() => txns.value.filter(x => !isConfirmedTransfer(x)).reduce(
  (s, x) => (x.amountCents > 0 ? { ...s, income: s.income + x.amountCents } : { ...s, spending: s.spending + x.amountCents }),
  { income: 0, spending: 0 }
))
const selectedTotal = computed(() => txns.value.filter(x => selected.value.has(x.id)).reduce((s, x) => s + x.amountCents, 0))

// Dialogs
const editing = ref<Txn | null>(null)
const txnOpen = ref(false)
const openTxn = (x: Txn | null) => ((editing.value = x), (txnOpen.value = true))
const find = (id: string) => txns.value.find(x => x.id === id) ?? null
const { highlighted } = useListShortcuts({ onCreate: () => openTxn(null), items: txns, onOpen: id => openTxn(find(id)), onEdit: id => openTxn(find(id)) })
const current = () => txns.value[highlighted.value]

const selected = ref(new Set<string>())
watch(query, () => (selected.value = new Set()))
function toggle(id: string) {
  const next = new Set(selected.value)
  if (!next.delete(id)) next.add(id)
  selected.value = next
}

// `l` works on the selection, else on the highlighted row; rows in a confirmed transfer have no category.
const picking = ref<Txn[]>([])
const pickerOpen = ref(false)
const pickKind = computed(() => picking.value.every(x => x.amountCents > 0) ? 'income' : 'expense')
const failed = ref(false)
const suggestion = ref<RuleDraft | null>(null)
function categorize() {
  const ids = selected.value.size ? selected.value : new Set([current()?.id])
  picking.value = txns.value.filter(x => ids.has(x.id) && !isConfirmedTransfer(x))
  if (picking.value.length) pickerOpen.value = true
}
async function pick(categoryId: string) {
  const [first, ...rest] = picking.value
  failed.value = false
  try {
    if (rest.length) await $fetch('/api/transactions/bulk', { method: 'PATCH', body: { ids: picking.value.map(x => x.id), categoryId } })
    else await $fetch(`/api/transactions/${first!.id}`, { method: 'PATCH', body: { categoryId } })
  } catch {
    failed.value = true
    return
  }
  selected.value = new Set()
  const pattern = merchantKey(first!.description)
  // A rule needs two characters, as on the server.
  if (!rest.length && pattern.length >= 2) {
    suggestion.value = { pattern, direction: first!.amountCents < 0 ? 'out' : 'in', categoryId, categoryName: categoryLabel.value.get(categoryId) ?? '' }
  }
  await Promise.all([refresh(), refreshNuxtData('needs-review')])
}
// The badge is the row's category control: it targets that row, like `l` on the highlighted one.
function categorizeRow(index: number) {
  highlighted.value = index
  selected.value = new Set()
  categorize()
}

const pairing = ref<Txn | null>(null)
const pairOpen = ref(false)
function markTransfer() {
  const x = current()
  if (!x || x.transfer) return
  pairing.value = x
  pairOpen.value = true
}

function toggleCurrent() {
  const x = current()
  if (x) toggle(x.id)
}
useShortcuts({ l: categorize, t: markTransfer, x: toggleCurrent })

const CATEGORY_KEY = 'L'
const hints = [
  { keys: ['J', 'K'], label: 'transactions.hints.move' },
  { keys: [CATEGORY_KEY], label: 'transactions.hints.category' },
  { keys: ['X'], label: 'transactions.hints.select' },
  { keys: ['T'], label: 'transactions.hints.transfer' },
  { keys: ['E'], label: 'transactions.hints.edit' }
]

const ring = 'outline-none focus-visible:ring-2 focus-visible:ring-acc'
// Filters read as chips: rounded, on the panel, with the chosen value as their text.
const control = `${ring} inline-flex max-w-56 items-center gap-1.5 rounded-full border border-line-strong bg-panel py-1.5 pr-2.5 pl-3 transition-colors hover:bg-hover`
const popup = 'popup min-w-(--anchor-width)'
const th = 'px-4 py-2 font-medium'
const kbd = 'rounded border border-line-strong px-1 text-micro leading-none'
</script>

<template>
  <div>
    <AppHeader :page="t(reviewing ? 'nav.needsReview' : 'personalNav.transactions')">
      <Button class="btn-primary ml-auto" @click="openTxn(null)">
        <PlusIcon aria-hidden="true" class="size-4" />{{ t('transactions.new') }}
        <CreateKeyHint />
      </Button>
    </AppHeader>

    <div class="flex flex-col gap-4 p-5">
      <dl class="card grid grid-cols-3 divide-x divide-line">
        <div class="min-w-0 px-3 py-3 sm:px-5 sm:py-4">
          <dt class="text-muted">
            {{ t('transactions.count') }}
          </dt>
          <dd class="mt-1 text-section sm:text-card-lead">
            {{ txns.length }}
          </dd>
        </div>
        <div class="min-w-0 px-3 py-3 sm:px-5 sm:py-4">
          <dt class="text-muted">
            {{ t('transactions.kinds.income') }}
          </dt>
          <dd class="mt-1 text-section sm:text-card-lead">
            <MoneyAmount :cents="totals.income" tone="auto" />
          </dd>
        </div>
        <div class="min-w-0 px-3 py-3 sm:px-5 sm:py-4">
          <dt class="text-muted">
            {{ t('transactions.kinds.expense') }}
          </dt>
          <dd class="mt-1 text-section sm:text-card-lead">
            <MoneyAmount :cents="totals.spending" tone="auto" />
          </dd>
        </div>
      </dl>

      <div class="flex flex-wrap items-center gap-2">
        <div class="flex items-center gap-1 rounded-full border border-line-strong bg-panel p-0.5">
          <Button class="icon-btn rounded-full" :aria-label="t('transactions.previousMonth')" @click="shiftMonth(-1)">
            <ChevronLeftIcon aria-hidden="true" class="size-4" />
          </Button>
          <span class="w-32 text-center font-medium capitalize">{{ monthLabel }}</span>
          <Button class="icon-btn rounded-full" :aria-label="t('transactions.nextMonth')" @click="shiftMonth(1)">
            <ChevronRightIcon aria-hidden="true" class="size-4" />
          </Button>
        </div>
        <Select presentation="auto" :value="query.accountId ?? ALL" :items="accountItems" @value-change="(v: string | null) => setFilter({ accountId: v && v !== ALL ? v : undefined })">
          <SelectTrigger :class="control" :aria-label="t('transactions.account')">
            <SelectValue class="truncate" />
            <ChevronDownIcon aria-hidden="true" class="size-3.5 shrink-0 text-muted" />
          </SelectTrigger>
          <SelectContent :class="popup">
            <SelectItem v-for="a in accountItems" :key="a.value" :value="a.value" class="option">
              <span class="truncate">{{ a.label }}</span>
              <SelectItemIndicator class="ml-auto pl-2">
                <CheckIcon aria-hidden="true" class="size-3.5" />
              </SelectItemIndicator>
            </SelectItem>
          </SelectContent>
        </Select>
        <Select presentation="auto" :value="categoryFilter" :items="categoryItems" @value-change="(v: string | null) => filterCategory(v ?? ALL)">
          <SelectTrigger :class="control" :aria-label="t('transactions.category')">
            <SelectValue class="truncate" />
            <ChevronDownIcon aria-hidden="true" class="size-3.5 shrink-0 text-muted" />
          </SelectTrigger>
          <SelectContent :class="popup">
            <SelectItem v-for="c in categoryItems.slice(0, 2)" :key="c.value" :value="c.value" class="option">
              {{ c.label }}
              <SelectItemIndicator class="ml-auto pl-2">
                <CheckIcon aria-hidden="true" class="size-3.5" />
              </SelectItemIndicator>
            </SelectItem>
            <SelectSeparator class="my-1 h-px bg-line" />
            <PersonalCategoryOptions :categories="categories" />
          </SelectContent>
        </Select>
        <Input
          type="search"
          :default-value="query.q ?? ''"
          :aria-label="t('transactions.search')"
          :placeholder="t('transactions.searchPlaceholder')"
          :class="[ring, 'w-full rounded-lg border border-line-strong bg-panel px-3 py-1.5 sm:ml-auto sm:w-64']"
          @change="(e: Event) => setFilter({ q: (e.target as HTMLInputElement).value.trim() || undefined })"
        />
      </div>

      <p v-if="error" role="alert" class="flex flex-wrap items-center gap-x-1.5 gap-y-2 text-warn">
        <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ t('transactions.loadFailed') }}
        <Button class="btn ml-2" @click="refresh()">
          {{ t('transactions.retry') }}
        </Button>
      </p>
      <p v-if="failed" role="alert" class="flex items-center gap-1.5 text-warn">
        <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ t('transactions.categorizeFailed') }}
      </p>

      <EmptyState v-if="!txns.length && reviewing" class="card" tone="pos" :icon="CircleCheckIcon" :title="t('transactions.allReviewed')" :text="t('transactions.allReviewedHint')" />
      <EmptyState v-else-if="!txns.length && filtered" class="card" :icon="SearchXIcon" :title="t('transactions.empty')">
        <Button class="btn" @click="setFilter({ accountId: undefined, categoryId: undefined, q: undefined })">
          {{ t('transactions.clearFilters') }}
        </Button>
      </EmptyState>
      <EmptyState v-else-if="!txns.length && !error" class="card" :icon="ListIcon" :title="t('transactions.emptyMonth', { month: monthLabel })" :text="t('transactions.emptyMonthHint')">
        <NuxtLink to="/personal/import" class="btn">
          <UploadIcon aria-hidden="true" class="size-3.5" />{{ t('personalNav.import') }}
        </NuxtLink>
      </EmptyState>
      <table v-else class="card w-full border-separate border-spacing-0 overflow-hidden">
        <thead class="sr-only sm:not-sr-only">
          <tr class="text-left text-meta text-faint">
            <th :class="[th, 'hidden w-0 sm:table-cell']">
              <span class="sr-only">{{ t('transactions.hints.select') }}</span>
            </th>
            <th :class="th">
              {{ t('transactions.description') }}
            </th>
            <th :class="[th, 'hidden w-56 lg:table-cell']">
              {{ t('transactions.category') }}
            </th>
            <th :class="[th, 'text-right']">
              {{ t('transactions.amount') }}
            </th>
            <th :class="[th, 'hidden w-0 sm:table-cell']">
              <span class="sr-only">{{ t('transactions.edit') }}</span>
            </th>
          </tr>
        </thead>
        <tbody v-for="day in days" :key="day.date">
          <tr class="bg-raise text-meta text-muted">
            <th colspan="5" scope="rowgroup" class="border-t border-line px-4 py-1.5 text-left font-medium">
              <span class="flex items-baseline justify-between gap-3">
                <span class="first-letter:uppercase">{{ date(day.date) }} · {{ t('transactions.countShort', day.rows.length) }}</span>
                <MoneyAmount :cents="day.totalCents" />
              </span>
            </th>
          </tr>
          <tr
            v-for="{ txn: x, index } in day.rows"
            :key="x.id"
            :data-highlighted="index === highlighted ? '' : undefined"
            :data-selected="selected.has(x.id) ? '' : undefined"
            class="group cursor-default hover:bg-hover data-highlighted:bg-hover data-selected:bg-acc-soft"
            @mouseenter="highlighted = index"
          >
            <td class="hidden w-0 border-t border-line py-2 pl-4 sm:table-cell">
              <Checkbox
                :checked="selected.has(x.id)"
                :aria-label="t('transactions.select', { description: x.description })"
                :class="[ring, 'grid size-4 place-items-center rounded border border-line-strong bg-panel data-checked:border-acc data-checked:bg-acc data-checked:text-on-acc']"
                @checked-change="toggle(x.id)"
              >
                <CheckboxIndicator>
                  <CheckIcon aria-hidden="true" class="size-3" />
                </CheckboxIndicator>
              </Checkbox>
            </td>
            <td class="w-full max-w-0 border-t border-line px-4 py-2" :title="x.note || x.description">
              <span class="flex items-center gap-3">
                <PersonalMerchantAvatar :text="txnTitle(x)" :hue="x.categoryId ? categoryById.get(x.categoryId)?.color : null" />
                <span class="min-w-0">
                  <span class="block truncate font-medium">{{ txnTitle(x) }}</span>
                  <span class="block truncate text-meta text-muted">{{ accountName.get(x.accountId) }}<template v-if="x.description.trim() && x.note"> · {{ x.note }}</template></span>
                  <!-- Below lg the tags sit under the text: a separate column would squeeze the description. -->
                  <PersonalTxnTags class="mt-1 lg:hidden" :txn="x" :category="x.categoryId ? categoryById.get(x.categoryId) ?? null : null" :label="x.categoryId ? categoryLabel.get(x.categoryId) : undefined" @categorize="categorizeRow(index)" />
                </span>
              </span>
            </td>
            <td class="hidden border-t border-line px-4 py-2 lg:table-cell">
              <PersonalTxnTags :txn="x" :category="x.categoryId ? categoryById.get(x.categoryId) ?? null : null" :label="x.categoryId ? categoryLabel.get(x.categoryId) : undefined" @categorize="categorizeRow(index)" />
            </td>
            <td class="border-t border-line px-4 py-2 text-right font-medium whitespace-nowrap">
              <MoneyAmount :cents="x.amountCents" :tone="isConfirmedTransfer(x) ? 'none' : 'auto'" />
            </td>
            <td class="hidden w-0 border-t border-line py-2 pr-3 sm:table-cell">
              <Button class="icon-btn opacity-0 group-hover:opacity-100 group-data-highlighted:opacity-100 focus-visible:opacity-100" :aria-label="t('transactions.edit')" :title="t('transactions.edit')" @click="openTxn(x)">
                <PencilIcon aria-hidden="true" class="size-3.5" />
              </Button>
            </td>
          </tr>
        </tbody>
      </table>

      <p class="hidden flex-wrap gap-3.5 text-meta text-faint md:flex">
        <span v-for="h in hints" :key="h.label" class="inline-flex items-center gap-1">
          <kbd v-for="k in h.keys" :key="k" :class="kbd">{{ k }}</kbd>{{ t(h.label) }}
        </span>
      </p>
    </div>

    <div
      v-if="selected.size"
      role="region"
      :aria-label="t('transactions.selected', selected.size)"
      class="fixed inset-x-3 bottom-[calc(var(--tab-bar-h)+1rem)] z-20 mx-auto flex max-w-xl items-center gap-3 rounded-xl border border-line-strong bg-panel px-4 py-2.5 shadow-lg md:left-[248px]"
    >
      <span class="font-medium">{{ t('transactions.selected', selected.size) }}</span>
      <MoneyAmount :cents="selectedTotal" class="text-muted" />
      <Button class="btn ml-auto py-1.5 font-medium" @click="categorize">
        <TagIcon aria-hidden="true" class="size-4" />{{ t('transactions.category') }}<kbd :class="kbd">{{ CATEGORY_KEY }}</kbd>
      </Button>
      <Button class="icon-btn" :aria-label="t('transactions.clearSelection')" :title="t('transactions.clearSelection')" @click="selected = new Set()">
        <XIcon aria-hidden="true" class="size-4" />
      </Button>
    </div>

    <PersonalTxnDialog v-model:open="txnOpen" :txn="editing" :accounts="accounts" :account-id="query.accountId ?? accounts[0]?.id ?? ''" :today="today" @saved="refresh()" />
    <PersonalCategoryPicker v-model:open="pickerOpen" :categories="categories" :kind="pickKind" :count="picking.length" @pick="pick" />
    <PersonalTransferPairDialog v-model:open="pairOpen" :txn="pairing" :accounts="accounts" @saved="refresh()" />
    <PersonalRuleSuggestion :suggestion="suggestion" @applied="refresh()" />
  </div>
</template>
