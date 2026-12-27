<script setup lang="ts">
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon, CircleAlertIcon, PencilIcon, PlusIcon } from '@lucide/vue'
import { addMonths, monthOf } from '#shared/project-math'
import { formatDate, type AppLocale } from '#shared/format'
import { merchantKey } from '#shared/ledger'
import { keyParts, shortcutKey } from '#shared/shortcuts'
import type { Account, Category, Txn } from '#shared/personal-types'
import type { RuleDraft } from '~/components/personal/RuleSuggestion.vue'

useLastContext().value = '/personal'
const { t, locale } = useI18n()
useHead({ title: () => `${t('personalNav.transactions')} · ${t('common.personalFinance')} · UnoFinance` })
const route = useRoute()
const today = useToday()

// Filters live in the query string, with the list endpoint's own names, so a link (from an account) lands filtered.
const param = (k: string) => (typeof route.query[k] === 'string' && route.query[k]) || undefined
const query = computed(() => ({
  month: param('month') ?? monthOf(today.value),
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
const categoryLabel = computed(() => {
  const byId = new Map(categories.value.map(c => [c.id, c]))
  return new Map(categories.value.map((c) => {
    const parent = c.parentId ? byId.get(c.parentId) : undefined
    return [c.id, parent ? `${parent.name} › ${c.name}` : c.name]
  }))
})

const ALL = 'all'
const UNCATEGORIZED = 'none'
const accountItems = computed(() => [{ value: ALL, label: t('transactions.allAccounts') }, ...accounts.value.map(a => ({ value: a.id, label: a.name }))])
const categoryItems = computed(() => [
  { value: ALL, label: t('transactions.allCategories') },
  { value: UNCATEGORIZED, label: t('transactions.uncategorized') },
  ...[...categoryLabel.value].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label))
])
const categoryFilter = computed(() => query.value.uncategorized ? UNCATEGORIZED : query.value.categoryId ?? ALL)
const filterCategory = (v: string) => setFilter({ categoryId: v === ALL || v === UNCATEGORIZED ? undefined : v, uncategorized: v === UNCATEGORIZED ? '1' : undefined })
const shiftMonth = (n: number) => setFilter({ month: monthOf(addMonths(`${query.value.month}-01`, n)) })
const monthLabel = computed(() => new Intl.DateTimeFormat(locale.value, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${query.value.month}-01`)))

// The server sorts newest first, so grouping keeps the list order the shortcuts walk.
const days = computed(() => {
  const groups = new Map<string, { txn: Txn, index: number }[]>()
  txns.value.forEach((txn, index) => groups.set(txn.bookedOn, [...(groups.get(txn.bookedOn) ?? []), { txn, index }]))
  return [...groups].map(([date, rows]) => ({ date, rows, totalCents: rows.reduce((s, r) => s + r.txn.amountCents, 0) }))
})
const date = (iso: string) => formatDate(iso, locale.value as AppLocale, 'long')
const isConfirmedTransfer = (x: Txn) => x.transfer?.status === 'confirmed'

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
  await refresh()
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

const createKey = keyParts(shortcutKey('create')).join(' ')
const CATEGORY_KEY = 'L'
const hints = [
  { keys: ['J', 'K'], label: 'transactions.hints.move' },
  { keys: [CATEGORY_KEY], label: 'transactions.hints.category' },
  { keys: ['X'], label: 'transactions.hints.select' },
  { keys: ['T'], label: 'transactions.hints.transfer' },
  { keys: ['E'], label: 'transactions.hints.edit' }
]

const ring = 'outline-none focus-visible:ring-2 focus-visible:ring-acc'
const btn = `${ring} inline-flex items-center gap-1 rounded-md border border-line-strong bg-panel px-2 py-1 hover:bg-hover`
const iconBtn = `${ring} grid size-7 place-items-center rounded-md text-muted hover:bg-hover hover:text-text`
const control = `${ring} rounded-md border border-line-strong bg-panel px-2 py-1`
const popup = 'min-w-(--anchor-width) max-h-72 overflow-y-auto rounded-md border border-line-strong bg-panel p-1 text-[13px] text-text shadow-lg'
const item = 'cursor-default rounded px-2 py-1 data-highlighted:bg-hover data-selected:font-semibold'
const th = 'px-3.5 py-1.5 font-medium'
const kbd = 'rounded border border-line-strong px-1 text-[11px] leading-none'
const badge = 'inline-flex items-center rounded border px-1.5 text-[11px] whitespace-nowrap'
</script>

<template>
  <div>
    <AppHeader :context="t('common.personalFinance')" :page="t('personalNav.transactions')">
      <Button :class="[ring, 'ml-auto flex items-center gap-2 rounded-md bg-acc px-2.5 py-1 font-semibold text-on-acc focus-visible:ring-offset-2 focus-visible:ring-offset-bg']" @click="openTxn(null)">
        <PlusIcon aria-hidden="true" class="size-3.5" />{{ t('transactions.new') }}
        <kbd class="rounded border border-current/35 px-1 text-[11px] leading-none opacity-80">{{ createKey }}</kbd>
      </Button>
    </AppHeader>

    <div class="flex max-w-[1180px] flex-col gap-3 p-5">
      <div class="flex flex-wrap items-center gap-2">
        <div class="flex items-center gap-1">
          <Button :class="iconBtn" :aria-label="t('transactions.previousMonth')" @click="shiftMonth(-1)">
            <ChevronLeftIcon aria-hidden="true" class="size-4" />
          </Button>
          <span class="w-32 text-center font-medium capitalize">{{ monthLabel }}</span>
          <Button :class="iconBtn" :aria-label="t('transactions.nextMonth')" @click="shiftMonth(1)">
            <ChevronRightIcon aria-hidden="true" class="size-4" />
          </Button>
        </div>
        <Select :value="query.accountId ?? ALL" :items="accountItems" @value-change="(v: string | null) => setFilter({ accountId: v && v !== ALL ? v : undefined })">
          <SelectTrigger :class="control" :aria-label="t('transactions.account')">
            <SelectValue />
          </SelectTrigger>
          <SelectContent :class="popup">
            <SelectItem v-for="a in accountItems" :key="a.value" :value="a.value" :class="item">
              {{ a.label }}
            </SelectItem>
          </SelectContent>
        </Select>
        <Select :value="categoryFilter" :items="categoryItems" @value-change="(v: string | null) => filterCategory(v ?? ALL)">
          <SelectTrigger :class="control" :aria-label="t('transactions.category')">
            <SelectValue />
          </SelectTrigger>
          <SelectContent :class="popup">
            <SelectItem v-for="c in categoryItems" :key="c.value" :value="c.value" :class="item">
              {{ c.label }}
            </SelectItem>
          </SelectContent>
        </Select>
        <Input
          type="search"
          :default-value="query.q ?? ''"
          :aria-label="t('transactions.search')"
          :placeholder="t('transactions.searchPlaceholder')"
          :class="[control, 'ml-auto w-56 bg-bg']"
          @change="(e: Event) => setFilter({ q: (e.target as HTMLInputElement).value.trim() || undefined })"
        />
      </div>

      <div v-if="selected.size" class="flex items-center gap-3 rounded-lg border border-line bg-panel px-3.5 py-2">
        <span class="font-medium">{{ t('transactions.selected', selected.size) }}</span>
        <Button :class="btn" @click="categorize">
          {{ t('transactions.category') }}<kbd :class="kbd">{{ CATEGORY_KEY }}</kbd>
        </Button>
        <Button :class="btn" @click="selected = new Set()">
          {{ t('transactions.clearSelection') }}
        </Button>
      </div>
      <p v-if="error" role="alert" class="flex items-center gap-1.5 text-warn">
        <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ t('transactions.loadFailed') }}
      </p>
      <p v-if="failed" role="alert" class="flex items-center gap-1.5 text-warn">
        <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ t('transactions.categorizeFailed') }}
      </p>

      <p v-if="!txns.length" class="rounded-lg border border-line bg-panel p-5 text-muted">
        {{ t('transactions.empty') }}
      </p>
      <table v-else class="w-full border-collapse overflow-hidden rounded-lg border border-line bg-panel">
        <thead>
          <tr class="text-left text-[11.5px] text-faint">
            <th :class="[th, 'w-0']">
              <span class="sr-only">{{ t('transactions.hints.select') }}</span>
            </th>
            <th :class="[th, 'w-2/5']">
              {{ t('transactions.description') }}
            </th>
            <th :class="th">
              {{ t('transactions.category') }}
            </th>
            <th :class="th">
              {{ t('transactions.account') }}
            </th>
            <th :class="[th, 'text-right']">
              {{ t('transactions.amount') }}
            </th>
            <th :class="[th, 'w-0']">
              <span class="sr-only">{{ t('transactions.edit') }}</span>
            </th>
          </tr>
        </thead>
        <tbody v-for="day in days" :key="day.date">
          <tr class="border-t border-line bg-bg text-[11.5px] text-faint">
            <th colspan="6" scope="rowgroup" class="px-3.5 py-1.5 text-left font-semibold">
              <span class="flex items-baseline justify-between gap-3">
                <span>{{ date(day.date) }}</span>
                <MoneyAmount :cents="day.totalCents" />
              </span>
            </th>
          </tr>
          <tr
            v-for="{ txn: x, index } in day.rows"
            :key="x.id"
            :data-highlighted="index === highlighted ? '' : undefined"
            :data-selected="selected.has(x.id) ? '' : undefined"
            class="cursor-default border-t border-line hover:bg-hover data-highlighted:bg-acc-soft data-highlighted:shadow-[inset_2px_0_0_var(--acc)] data-selected:bg-acc-soft"
            @mouseenter="highlighted = index"
          >
            <td class="py-1 pl-3.5">
              <Checkbox
                :checked="selected.has(x.id)"
                :aria-label="t('transactions.select', { description: x.description })"
                :class="[ring, 'grid size-4 place-items-center rounded border border-line-strong bg-bg data-checked:border-acc data-checked:bg-acc data-checked:text-on-acc']"
                @checked-change="toggle(x.id)"
              >
                <CheckboxIndicator>
                  <CheckIcon aria-hidden="true" class="size-3" />
                </CheckboxIndicator>
              </Checkbox>
            </td>
            <td class="max-w-0 truncate px-3.5 py-2" :title="x.note || x.description">
              {{ x.description }}
            </td>
            <td class="px-3.5 py-2">
              <span class="inline-flex flex-wrap items-center gap-1.5">
                <span v-if="isConfirmedTransfer(x)" :class="[badge, 'border-line-strong text-muted']">{{ t(`transactions.transferKinds.${x.transfer!.kind}`) }}</span>
                <template v-else>
                  <span v-if="x.categoryId">{{ categoryLabel.get(x.categoryId) }}</span>
                  <span v-else class="text-muted">{{ t('transactions.uncategorized') }}</span>
                  <span v-if="x.transfer" :class="[badge, 'border-warn/40 bg-warn/10 text-warn']">
                    {{ t('transactions.pending', { kind: t(`transactions.transferKinds.${x.transfer.kind}`) }) }}
                  </span>
                </template>
              </span>
            </td>
            <td class="px-3.5 py-2 whitespace-nowrap text-muted">
              {{ accountName.get(x.accountId) }}
            </td>
            <td class="px-3.5 py-2 text-right">
              <MoneyAmount :cents="x.amountCents" :tone="isConfirmedTransfer(x) ? 'none' : 'auto'" />
            </td>
            <td class="px-2 py-1">
              <Button :class="iconBtn" :aria-label="t('transactions.edit')" :title="t('transactions.edit')" @click="openTxn(x)">
                <PencilIcon aria-hidden="true" class="size-3.5" />
              </Button>
            </td>
          </tr>
        </tbody>
      </table>

      <p class="flex flex-wrap gap-3.5 text-faint">
        <span v-for="h in hints" :key="h.label" class="inline-flex items-center gap-1">
          <kbd v-for="k in h.keys" :key="k" :class="kbd">{{ k }}</kbd>{{ t(h.label) }}
        </span>
      </p>
    </div>

    <PersonalTxnDialog v-model:open="txnOpen" :txn="editing" :accounts="accounts" :account-id="query.accountId ?? accounts[0]?.id ?? ''" :today="today" @saved="refresh()" />
    <PersonalCategoryPicker v-model:open="pickerOpen" :categories="categories" :kind="pickKind" :count="picking.length" @pick="pick" />
    <PersonalTransferPairDialog v-model:open="pairOpen" :txn="pairing" :accounts="accounts" @saved="refresh()" />
    <PersonalRuleSuggestion :suggestion="suggestion" @applied="refresh()" />
  </div>
</template>
