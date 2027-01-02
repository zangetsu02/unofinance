<script setup lang="ts">
/**
 * Marks `txn` as a transfer: pairs it with a movement of the opposite amount on another account within 30 days,
 * or creates its counterpart on a cash or card account. The transfer is confirmed at once. Emits `saved`.
 */
import { ArrowRightIcon, CircleAlertIcon } from '@lucide/vue'
import { addMonths, monthOf } from '#shared/project-math'
import { formatDate, type AppLocale } from '#shared/format'
import type { Account, Txn } from '#shared/personal-types'
import { txnTitle } from '#shared/ledger'

const props = defineProps<{ txn: Txn | null, accounts: Account[] }>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ saved: [] }>()
const { t, locale } = useI18n()

// Same limit as POST /api/transfers.
const MAX_DAYS = 30
const DAY_MS = 86_400_000

const candidates = ref<Txn[]>([])
const loading = ref(false)
const error = ref('')
const pending = ref(false)

// The list endpoint is per month: 30 days either side never reach past the next or previous month.
async function load(x: Txn) {
  const first = `${monthOf(x.bookedOn)}-01`
  const months = [-1, 0, 1].map(n => monthOf(addMonths(first, n)))
  const lists = await Promise.all(months.map(month => $fetch<Txn[]>('/api/transactions', { query: { month } })))
  candidates.value = lists.flat().filter(c => c.amountCents === -x.amountCents && c.accountId !== x.accountId && !c.transfer
    && Math.abs(Date.parse(c.bookedOn) - Date.parse(x.bookedOn)) <= MAX_DAYS * DAY_MS)
}

watch(open, async (v) => {
  if (!v || !props.txn) return
  candidates.value = []
  error.value = ''
  loading.value = true
  try {
    await load(props.txn)
  } catch {
    error.value = t('transactions.loadFailed')
  } finally {
    loading.value = false
  }
})

// Cash and card accounts can get a generated counterpart: they have no CSV that would bring it.
const targets = computed(() => props.accounts.filter(a => (a.kind === 'cash' || a.kind === 'card') && a.id !== props.txn?.accountId))
const accountName = (id: string) => props.accounts.find(a => a.id === id)?.name ?? ''
const date = (iso: string) => formatDate(iso, locale.value as AppLocale)

async function pair(body: Record<string, string>) {
  if (pending.value) return
  pending.value = true
  try {
    await $fetch('/api/transfers', { method: 'POST', body })
    open.value = false
    emit('saved')
  } catch {
    error.value = t('transactions.pairFailed')
  } finally {
    pending.value = false
  }
}
const withTxn = (c: Txn) => pair(props.txn!.amountCents < 0 ? { outId: props.txn!.id, inId: c.id } : { outId: c.id, inId: props.txn!.id })
const onAccount = (a: Account) => pair({ txnId: props.txn!.id, accountId: a.id })

const ring = 'outline-none focus-visible:ring-2 focus-visible:ring-acc'
const option = `${ring} flex w-full items-center gap-3 rounded-md px-2 py-1.5 text-left hover:bg-hover disabled:opacity-60`
const heading = 'text-section text-text'
</script>

<template>
  <Dialog presentation="auto" :open="open" @open-change="(v: boolean) => (open = v)">
    <DialogBackdrop class="fixed inset-0 bg-bg/60" />
    <DialogContent class="dialog top-[12%] flex w-136 flex-col gap-3 shadow-lg">
      <div class="flex flex-col gap-1">
        <DialogTitle class="text-section">
          {{ t('transactions.pairTitle') }}
        </DialogTitle>
        <DialogDescription class="text-muted">
          {{ t('transactions.pairDescription', { description: txn ? txnTitle(txn) : '' }) }}
        </DialogDescription>
      </div>
      <section class="flex flex-col gap-1">
        <h3 :class="heading">
          {{ t('transactions.candidates') }}
        </h3>
        <p v-if="loading" class="text-muted" aria-live="polite">
          {{ t('reports.loading') }}
        </p>
        <p v-else-if="!candidates.length && !error" class="text-muted">
          {{ t('transactions.noCandidates') }}
        </p>
        <Button v-for="c in candidates" :key="c.id" :disabled="pending" :class="option" @click="withTxn(c)">
          <span class="num w-20 shrink-0 text-muted">{{ date(c.bookedOn) }}</span>
          <span class="min-w-0 grow truncate">{{ txnTitle(c) }}</span>
          <span class="shrink-0 text-muted">{{ accountName(c.accountId) }}</span>
          <MoneyAmount :cents="c.amountCents" tone="auto" class="shrink-0" />
        </Button>
      </section>
      <section v-if="targets.length" class="flex flex-col gap-1">
        <Button v-for="a in targets" :key="a.id" :disabled="pending" :class="option" @click="onAccount(a)">
          <ArrowRightIcon aria-hidden="true" class="size-3.5 shrink-0 text-muted" />{{ t('transactions.createOn', { account: a.name }) }}
        </Button>
      </section>
      <p v-if="error" role="alert" class="flex items-center gap-1.5 text-warn">
        <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ error }}
      </p>
      <div class="flex justify-end">
        <DialogClose type="button" class="btn">
          {{ t('common.cancel') }}
        </DialogClose>
      </div>
    </DialogContent>
  </Dialog>
</template>
