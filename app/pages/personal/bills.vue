<script setup lang="ts">
import { CircleAlertIcon, PencilIcon, PlusIcon, ReceiptTextIcon, ScanSearchIcon, Trash2Icon } from '@lucide/vue'
import { AlertDialog, AlertDialogBackdrop, AlertDialogClose, AlertDialogContent, AlertDialogDescription, AlertDialogTitle, createConfirm } from '@ui-sdk/vue/alert-dialog'
import { billDueOn, type billsView } from '#shared/bills'
import { addMonths, monthOf } from '#shared/project-math'
import { formatDate, type AppLocale } from '#shared/format'
import { keyParts, shortcutKey } from '#shared/shortcuts'
import type { Account, Bill, BillMonthStatus, Category } from '#shared/personal-types'

type BillsView = ReturnType<typeof billsView> & { proposed: Bill[] }
type Section = 'overdue' | 'thisMonth' | 'next'

useLastContext().value = '/personal'
const { t, locale } = useI18n()
useHead({ title: () => `${t('personalNav.bills')} · ${t('common.personalFinance')} · UnoFinance` })
const empty: BillsView = { overdue: [], thisMonth: [], next: [], subscriptionsMonthlyCents: 0, subscriptionsYearlyCents: 0, proposed: [] }
const { data: view, refresh } = await useFetch<BillsView>('/api/bills', { default: () => empty })
const { data: accounts } = await useFetch<Account[]>('/api/accounts', { key: 'accounts', default: () => [] })
const { data: categories } = await useFetch<Category[]>('/api/categories', { default: () => [] })

const today = useToday()
const month = computed(() => monthOf(today.value))
const nextMonth = computed(() => monthOf(addMonths(`${month.value}-01`, 1)))
const date = (d: string) => formatDate(d, locale.value as AppLocale)
const accountName = (id: string) => accounts.value.find(a => a.id === id)?.name ?? ''

// One row per bill and period: a bill due this month shows again under next month, so the row id carries the section.
const rows = computed(() => [
  ...view.value.overdue.map(bill => ({ section: 'overdue' as Section, bill, status: 'overdue' as BillMonthStatus, dueOn: billDueOn(bill, month.value) })),
  ...view.value.thisMonth.map(r => ({ section: 'thisMonth' as Section, bill: r.bill, status: r.status, dueOn: billDueOn(r.bill, month.value) })),
  ...view.value.next.map(bill => ({ section: 'next' as Section, bill, status: 'due' as BillMonthStatus, dueOn: billDueOn(bill, nextMonth.value) }))
].map(r => ({ ...r, id: `${r.section}-${r.bill.id}` })))
const sections = computed(() => (['overdue', 'thisMonth', 'next'] as const)
  .map(key => ({ key, rows: rows.value.filter(r => r.section === key) }))
  .filter(s => s.key !== 'overdue' || s.rows.length))
const nothing = computed(() => !rows.value.length && !view.value.proposed.length)

const editing = ref<Bill | null>(null)
const dialogOpen = ref(false)
function openDialog(bill: Bill | null) {
  editing.value = bill
  dialogOpen.value = true
}
const edit = (rowId: string) => openDialog(rows.value.find(r => r.id === rowId)?.bill ?? null)
const { highlighted } = useListShortcuts({ onCreate: () => openDialog(null), items: rows, onOpen: edit, onEdit: edit })

const failed = ref(false)
const detectedNone = ref(false)
const busy = ref(false)
async function run(request: () => Promise<unknown>) {
  if (busy.value) return
  failed.value = false
  detectedNone.value = false
  busy.value = true
  try {
    await request()
    await refresh()
  } catch {
    failed.value = true
  } finally {
    busy.value = false
  }
}
const setStatus = (bill: Bill, status: 'active' | 'dismissed') => run(() => $fetch(`/api/bills/${bill.id}`, { method: 'PATCH', body: { status } }))
const detect = () => run(async () => {
  detectedNone.value = !(await $fetch<Bill[]>('/api/bills/detect', { method: 'POST' })).length
})

const confirm = createConfirm<{ name: string }>()
const ConfirmContent = AlertDialogContent<{ name: string }>
async function remove(bill: Bill) {
  if (await confirm({ name: bill.name })) await run(() => $fetch(`/api/bills/${bill.id}`, { method: 'DELETE' }))
}

// Outflows read as negative, income as positive.
const signed = (bill: Bill) => (bill.kind === 'income' ? bill.amountCents : -bill.amountCents)

const createKey = keyParts(shortcutKey('create')).join(' ')
const heading = 'mb-3 text-section text-text'
const list = 'overflow-hidden card'
const item = 'flex items-center gap-4 border-t border-line px-3.5 py-2 first:border-t-0'
const pillWarn = 'rounded-full border border-warn/40 bg-warn/10 px-1.5 text-micro whitespace-nowrap text-warn'
</script>

<template>
  <div>
    <AppHeader :page="t('personalNav.bills')">
      <Button class="btn ml-auto" :disabled="busy" @click="detect">
        <ScanSearchIcon aria-hidden="true" class="size-3.5" />{{ t('bills.detect') }}
      </Button>
      <Button class="btn-primary" @click="openDialog(null)">
        <PlusIcon aria-hidden="true" class="size-3.5" />{{ t('bills.new') }}
        <kbd class="rounded border border-current/35 px-1 text-micro leading-none opacity-80">{{ createKey }}</kbd>
      </Button>
    </AppHeader>

    <div class="flex flex-col gap-6 p-5">
      <p v-if="failed" role="alert" class="flex items-center gap-1.5 text-warn">
        <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ t('bills.failed') }}
      </p>
      <p v-if="detectedNone" role="status" class="text-muted">
        {{ t('bills.detectNone') }}
      </p>

      <!-- Only once there are bills: two zeros say nothing. -->
      <dl v-if="!nothing" data-totals class="card grid grid-cols-2 divide-x divide-line sm:max-w-xl">
        <div class="flex flex-col gap-1 px-4 py-3">
          <dt class="text-muted">
            {{ t('bills.subscriptionsMonthly') }}
          </dt>
          <dd class="text-card-lead">
            <MoneyAmount :cents="view.subscriptionsMonthlyCents" />
          </dd>
        </div>
        <div class="flex flex-col gap-1 px-4 py-3">
          <dt class="text-muted">
            {{ t('bills.subscriptionsYearly') }}
          </dt>
          <dd class="text-card-lead">
            <MoneyAmount :cents="view.subscriptionsYearlyCents" />
          </dd>
        </div>
      </dl>

      <section v-if="view.proposed.length" aria-labelledby="bills-proposed">
        <h2 id="bills-proposed" :class="heading">
          {{ t('bills.proposals') }}
        </h2>
        <p class="mb-2 text-muted">
          {{ t('bills.proposalsHint') }}
        </p>
        <ul :class="list">
          <li v-for="b in view.proposed" :key="b.id" :class="item">
            <span class="flex min-w-0 grow flex-col">
              <span class="truncate font-medium">{{ b.name }}</span>
              <span class="text-muted">{{ t(`bills.kinds.${b.kind}`) }} · {{ accountName(b.accountId) }} · {{ t('bills.onDay', { day: b.dueDay }) }}<template v-if="b.amountMode === 'average'"> · {{ t('bills.average') }}</template></span>
            </span>
            <MoneyAmount :cents="signed(b)" tone="auto" />
            <span class="flex gap-1.5">
              <Button class="btn-primary" :disabled="busy" @click="setStatus(b, 'active')">{{ t('bills.confirm') }}</Button>
              <Button class="btn" :disabled="busy" @click="setStatus(b, 'dismissed')">{{ t('bills.dismiss') }}</Button>
            </span>
          </li>
        </ul>
      </section>

      <EmptyState v-if="nothing" class="card" :icon="ReceiptTextIcon" :title="t('bills.empty')">
        <span class="flex flex-wrap justify-center gap-2">
          <Button class="btn-primary" :disabled="busy" @click="detect">
            <ScanSearchIcon aria-hidden="true" class="size-3.5" />{{ t('bills.detect') }}
          </Button>
          <Button class="btn" @click="openDialog(null)">
            {{ t('bills.new') }}
          </Button>
        </span>
      </EmptyState>
      <template v-else>
        <section v-for="s in sections" :key="s.key" :aria-labelledby="`bills-${s.key}`">
          <h2 :id="`bills-${s.key}`" :class="heading">
            {{ t(`bills.${s.key}`) }}
          </h2>
          <EmptyState v-if="!s.rows.length" class="card" :icon="ReceiptTextIcon" :title="t('bills.emptySection')" />
          <ul v-else :class="list">
            <li
              v-for="r in s.rows"
              :key="r.id"
              :data-highlighted="rows.indexOf(r) === highlighted ? '' : undefined"
              :class="[item, 'hover:bg-hover data-highlighted:bg-acc-soft']"
              @mouseenter="highlighted = rows.indexOf(r)"
            >
              <span class="flex min-w-0 grow flex-col">
                <span class="truncate font-medium">{{ r.bill.name }}</span>
                <span class="text-muted">{{ t(`bills.kinds.${r.bill.kind}`) }} · {{ accountName(r.bill.accountId) }}<template v-if="r.bill.amountMode === 'average'"> · {{ t('bills.average') }}</template></span>
              </span>
              <span v-if="r.status === 'overdue'" :class="pillWarn">{{ t('bills.status.overdue', { date: date(r.dueOn) }) }}</span>
              <span v-else class="text-muted">{{ t(`bills.status.${r.status}`, { date: date(r.dueOn) }) }}</span>
              <MoneyAmount :cents="signed(r.bill)" tone="auto" />
              <span class="flex gap-0.5">
                <Button class="icon-btn" :aria-label="t('bills.editOf', { name: r.bill.name })" :title="t('bills.edit')" @click="openDialog(r.bill)">
                  <PencilIcon aria-hidden="true" class="size-3.5" />
                </Button>
                <Button class="icon-btn" :aria-label="t('bills.deleteOf', { name: r.bill.name })" :title="t('bills.delete')" @click="remove(r.bill)">
                  <Trash2Icon aria-hidden="true" class="size-3.5" />
                </Button>
              </span>
            </li>
          </ul>
        </section>
      </template>
    </div>

    <PersonalBillDialog v-model:open="dialogOpen" :bill="editing" :accounts="accounts" :categories="categories" :today="today" @saved="refresh()" />

    <AlertDialog :controller="confirm.controller">
      <AlertDialogBackdrop class="fixed inset-0 bg-bg/60" />
      <ConfirmContent v-slot="{ state }" class="fixed top-1/4 left-1/2 w-96 -translate-x-1/2 rounded-lg border border-line-strong bg-panel p-4 text-sm text-text shadow-lg">
        <AlertDialogTitle class="text-section">
          {{ t('bills.deleteTitle', { name: state.payload?.name ?? '' }) }}
        </AlertDialogTitle>
        <AlertDialogDescription class="mt-1 text-muted">
          {{ t('bills.deleteText') }}
        </AlertDialogDescription>
        <div class="mt-3 flex justify-end gap-2">
          <AlertDialogClose class="btn">
            {{ t('common.cancel') }}
          </AlertDialogClose>
          <AlertDialogClose value="confirm" class="btn-primary">
            {{ t('bills.delete') }}
          </AlertDialogClose>
        </div>
      </ConfirmContent>
    </AlertDialog>
  </div>
</template>
