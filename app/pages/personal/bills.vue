<script setup lang="ts">
import { CircleAlertIcon, PencilIcon, PlusIcon, ScanSearchIcon, Trash2Icon } from '@lucide/vue'
import { AlertDialog, AlertDialogBackdrop, AlertDialogClose, AlertDialogContent, AlertDialogDescription, AlertDialogTitle, createConfirm } from '@ui-sdk/vue/alert-dialog'
import { billDueOn } from '#shared/bills'
import { addMonths, monthOf } from '#shared/project-math'
import { formatDate, type AppLocale } from '#shared/format'
import { keyParts, shortcutKey } from '#shared/shortcuts'
import type { Account, Bill, BillMonthStatus, Category } from '#shared/personal-types'

type BillsView = {
  overdue: Bill[], thisMonth: { bill: Bill, status: 'paid' | 'due' }[], next: Bill[],
  subscriptionsMonthlyCents: number, subscriptionsYearlyCents: number, proposed: Bill[]
}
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
  ...view.value.thisMonth.map(r => ({ section: 'thisMonth' as Section, bill: r.bill, status: r.status as BillMonthStatus, dueOn: billDueOn(r.bill, month.value) })),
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
async function run(request: () => Promise<unknown>) {
  failed.value = false
  detectedNone.value = false
  try {
    await request()
    await refresh()
  } catch {
    failed.value = true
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
const ring = 'outline-none focus-visible:ring-2 focus-visible:ring-acc'
const btn = `${ring} inline-flex items-center gap-1 rounded-md border border-line-strong bg-panel px-2 py-0.5 hover:bg-hover`
const iconBtn = `${ring} grid size-7 place-items-center rounded-md text-muted hover:bg-hover hover:text-text`
const primary = `${ring} rounded-md bg-acc px-2 py-0.5 font-semibold text-on-acc focus-visible:ring-offset-2 focus-visible:ring-offset-panel`
const heading = 'mb-2 text-[11.5px] font-medium text-faint'
const list = 'overflow-hidden rounded-lg border border-line bg-panel'
const item = 'flex items-center gap-4 border-t border-line px-3.5 py-2 first:border-t-0'
const card = 'flex flex-col gap-1 rounded-lg border border-line bg-panel px-4 py-3'
const pillWarn = 'rounded-full border border-warn/40 bg-warn/10 px-1.5 text-[11px] whitespace-nowrap text-warn'
</script>

<template>
  <div>
    <AppHeader :context="t('common.personalFinance')" :page="t('personalNav.bills')">
      <Button :class="[btn, 'ml-auto py-1 font-semibold']" @click="detect">
        <ScanSearchIcon aria-hidden="true" class="size-3.5" />{{ t('bills.detect') }}
      </Button>
      <Button :class="[ring, 'flex items-center gap-2 rounded-md bg-acc px-2.5 py-1 font-semibold text-on-acc focus-visible:ring-offset-2 focus-visible:ring-offset-bg']" @click="openDialog(null)">
        <PlusIcon aria-hidden="true" class="size-3.5" />{{ t('bills.new') }}
        <kbd class="rounded border border-current/35 px-1 text-[11px] leading-none opacity-80">{{ createKey }}</kbd>
      </Button>
    </AppHeader>

    <div class="flex max-w-[1180px] flex-col gap-6 p-5">
      <p v-if="failed" role="alert" class="flex items-center gap-1.5 text-warn">
        <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ t('bills.failed') }}
      </p>
      <p v-if="detectedNone" role="status" class="text-muted">
        {{ t('bills.detectNone') }}
      </p>

      <section data-totals class="grid grid-cols-2 gap-3 sm:max-w-xl">
        <div :class="card">
          <span class="text-muted">{{ t('bills.subscriptionsMonthly') }}</span>
          <MoneyAmount :cents="view.subscriptionsMonthlyCents" class="text-xl font-semibold" />
        </div>
        <div :class="card">
          <span class="text-muted">{{ t('bills.subscriptionsYearly') }}</span>
          <MoneyAmount :cents="view.subscriptionsYearlyCents" class="text-xl font-semibold" />
        </div>
      </section>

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
              <Button :class="primary" @click="setStatus(b, 'active')">{{ t('bills.confirm') }}</Button>
              <Button :class="btn" @click="setStatus(b, 'dismissed')">{{ t('bills.dismiss') }}</Button>
            </span>
          </li>
        </ul>
      </section>

      <div v-if="nothing" class="flex flex-col items-start gap-3 rounded-lg border border-line bg-panel p-5 text-muted">
        <p>{{ t('bills.empty') }}</p>
        <Button :class="[btn, 'py-1 font-semibold text-text']" @click="openDialog(null)">
          {{ t('bills.new') }}
        </Button>
      </div>
      <template v-else>
        <section v-for="s in sections" :key="s.key" :aria-labelledby="`bills-${s.key}`">
          <h2 :id="`bills-${s.key}`" :class="heading">
            {{ t(`bills.${s.key}`) }}
          </h2>
          <p v-if="!s.rows.length" class="rounded-lg border border-line bg-panel p-5 text-muted">
            {{ t('bills.emptySection') }}
          </p>
          <ul v-else :class="list">
            <li
              v-for="r in s.rows"
              :key="r.id"
              :data-highlighted="rows.indexOf(r) === highlighted ? '' : undefined"
              :class="[item, 'hover:bg-hover data-highlighted:bg-acc-soft data-highlighted:shadow-[inset_2px_0_0_var(--acc)]']"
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
                <Button :class="iconBtn" :aria-label="t('bills.editOf', { name: r.bill.name })" :title="t('bills.edit')" @click="openDialog(r.bill)">
                  <PencilIcon aria-hidden="true" class="size-3.5" />
                </Button>
                <Button :class="iconBtn" :aria-label="t('bills.deleteOf', { name: r.bill.name })" :title="t('bills.delete')" @click="remove(r.bill)">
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
      <ConfirmContent v-slot="{ state }" class="fixed top-1/4 left-1/2 w-96 -translate-x-1/2 rounded-lg border border-line-strong bg-panel p-4 text-[13px] text-text shadow-lg">
        <AlertDialogTitle class="font-semibold">
          {{ t('bills.deleteTitle', { name: state.payload?.name ?? '' }) }}
        </AlertDialogTitle>
        <AlertDialogDescription class="mt-1 text-muted">
          {{ t('bills.deleteText') }}
        </AlertDialogDescription>
        <div class="mt-3 flex justify-end gap-2">
          <AlertDialogClose :class="[ring, 'rounded-md border border-line-strong bg-panel px-2.5 py-1 font-semibold hover:bg-hover']">
            {{ t('common.cancel') }}
          </AlertDialogClose>
          <AlertDialogClose value="confirm" :class="[ring, 'rounded-md bg-acc px-2.5 py-1 font-semibold text-on-acc']">
            {{ t('bills.delete') }}
          </AlertDialogClose>
        </div>
      </ConfirmContent>
    </AlertDialog>
  </div>
</template>
