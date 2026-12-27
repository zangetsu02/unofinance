<script setup lang="ts">
import { CircleAlertIcon, UnlinkIcon } from '@lucide/vue'
import { AlertDialog, AlertDialogBackdrop, AlertDialogClose, AlertDialogContent, AlertDialogDescription, AlertDialogTitle, createConfirm } from '@ui-sdk/vue/alert-dialog'
import type { Account, Transfer, TransferKind } from '#shared/personal-types'

const KINDS: TransferKind[] = ['transfer', 'card_payment']
const DAY_MS = 86_400_000

useLastContext().value = '/personal'
const { t } = useI18n()
useHead({ title: () => `${t('personalNav.transfers')} · ${t('common.personalFinance')} · UnoFinance` })
const { data: accounts } = await useFetch<Account[]>('/api/accounts', { key: 'accounts', default: () => [] })
const { data: pending, refresh: refreshPending } = await useFetch<Transfer[]>('/api/transfers', { query: { status: 'pending' }, default: () => [] })
const { data: confirmed, refresh: refreshConfirmed } = await useFetch<Transfer[]>('/api/transfers', { query: { status: 'confirmed' }, default: () => [] })

const accountName = (id: string) => accounts.value.find(a => a.id === id)?.name ?? ''
const gapDays = (x: Transfer) => Math.round(Math.abs(Date.parse(x.in.bookedOn) - Date.parse(x.out.bookedOn)) / DAY_MS)

// The kind picked on a pending row is sent with its confirmation.
const kinds = ref<Record<string, TransferKind>>({})
const kindOf = (x: Transfer) => kinds.value[x.id] ?? x.kind

const failed = ref(false)
async function run(request: () => Promise<unknown>) {
  failed.value = false
  try {
    await request()
    await Promise.all([refreshPending(), refreshConfirmed()])
  } catch {
    failed.value = true
  }
}
const patch = (id: string, body: { status: 'confirmed' | 'rejected', kind?: TransferKind }) => run(() => $fetch(`/api/transfers/${id}`, { method: 'PATCH', body }))
const confirmTransfer = (x: Transfer) => patch(x.id, { status: 'confirmed', kind: kindOf(x) })
const reject = (x: Transfer) => patch(x.id, { status: 'rejected' })

const confirm = createConfirm<{ generated: boolean }>()
const ConfirmContent = AlertDialogContent<{ generated: boolean }>
async function unlink(x: Transfer) {
  if (await confirm({ generated: x.generated })) await run(() => $fetch(`/api/transfers/${x.id}`, { method: 'DELETE' }))
}

// Enter confirms the highlighted proposal; rejecting has no key on purpose, so it can't happen by accident.
const noop = () => {}
const { highlighted } = useListShortcuts({ onCreate: noop, items: pending, onOpen: id => confirmTransfer(pending.value.find(x => x.id === id)!), onEdit: noop })

const ring = 'outline-none focus-visible:ring-2 focus-visible:ring-acc'
const btn = `${ring} inline-flex items-center gap-1 rounded-md border border-line-strong bg-panel px-2 py-0.5 hover:bg-hover`
const primary = `${ring} rounded-md bg-acc px-2 py-0.5 font-semibold text-on-acc focus-visible:ring-offset-2 focus-visible:ring-offset-panel`
const heading = 'mb-2 text-[11.5px] font-medium text-faint'
const list = 'overflow-hidden rounded-lg border border-line bg-panel'
const item = 'flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line px-3.5 py-2.5 first:border-t-0'
const empty = 'rounded-lg border border-line bg-panel p-5 text-muted'
const pillWarn = 'rounded-full border border-warn/40 bg-warn/10 px-1.5 text-[11px] whitespace-nowrap text-warn'
const seg = {
  root: 'relative inline-flex w-fit isolate rounded-md border border-line bg-panel p-0.5',
  indicator: 'absolute -z-10 rounded bg-hover top-(--segmented-control-indicator-top) left-(--segmented-control-indicator-left) w-(--segmented-control-indicator-width) h-(--segmented-control-indicator-height)',
  item: 'rounded border border-transparent px-2 py-0.5 text-muted outline-none focus-visible:ring-2 focus-visible:ring-acc data-[checked]:border-line-strong data-[checked]:font-semibold data-[checked]:text-text'
}
</script>

<template>
  <div>
    <AppHeader :context="t('common.personalFinance')" :page="t('personalNav.transfers')" />

    <div class="flex max-w-[1180px] flex-col gap-6 p-5">
      <p v-if="failed" role="alert" class="flex items-center gap-1.5 text-warn">
        <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ t('transfers.failed') }}
      </p>

      <section aria-labelledby="transfers-pending">
        <h2 id="transfers-pending" :class="heading">
          {{ t('transfers.pending') }}
        </h2>
        <p v-if="!pending.length" :class="empty">
          {{ t('transfers.emptyPending') }}
        </p>
        <template v-else>
          <p class="mb-2 text-muted">
            {{ t('transfers.pendingHint') }}
          </p>
          <ul :class="list">
            <li
              v-for="(x, i) in pending"
              :key="x.id"
              :data-highlighted="i === highlighted ? '' : undefined"
              :class="[item, 'hover:bg-hover data-highlighted:bg-acc-soft data-highlighted:shadow-[inset_2px_0_0_var(--acc)]']"
              @mouseenter="highlighted = i"
            >
              <PersonalTransferPair :from="x.out" :to="x.in" :from-account="accountName(x.out.accountId)" :to-account="accountName(x.in.accountId)" />
              <span class="flex flex-col items-start gap-1">
                <span :class="pillWarn">{{ t('transfers.pendingStatus') }}</span>
                <span class="text-muted">{{ t('transfers.gap', gapDays(x)) }}</span>
              </span>
              <span class="ml-auto flex items-center gap-1.5">
                <SegmentedControl :aria-label="t('transfers.kind')" :class="seg.root" :value="kindOf(x)" @value-change="(v: string | null) => v && (kinds[x.id] = v as TransferKind)">
                  <SegmentedControlIndicator :class="seg.indicator" />
                  <SegmentedControlItem v-for="k in KINDS" :key="k" :value="k" :class="seg.item">
                    {{ t(`transfers.kinds.${k}`) }}
                  </SegmentedControlItem>
                </SegmentedControl>
                <Button :class="primary" @click="confirmTransfer(x)">{{ t('transfers.confirm') }}</Button>
                <Button :class="btn" @click="reject(x)">{{ t('transfers.reject') }}</Button>
              </span>
            </li>
          </ul>
        </template>
      </section>

      <section aria-labelledby="transfers-confirmed">
        <h2 id="transfers-confirmed" :class="heading">
          {{ t('transfers.confirmed') }}
        </h2>
        <p v-if="!confirmed.length" :class="empty">
          {{ t('transfers.emptyConfirmed') }}
        </p>
        <ul v-else :class="list">
          <li v-for="x in confirmed" :key="x.id" :class="item">
            <PersonalTransferPair :from="x.out" :to="x.in" :from-account="accountName(x.out.accountId)" :to-account="accountName(x.in.accountId)" />
            <span class="flex flex-col items-start gap-1 text-muted">
              {{ t(`transfers.kinds.${x.kind}`) }}
              <span v-if="x.generated">{{ t('transfers.generated') }}</span>
            </span>
            <Button :class="[btn, 'ml-auto']" @click="unlink(x)">
              <UnlinkIcon aria-hidden="true" class="size-3.5" />{{ t('transfers.unlink') }}
            </Button>
          </li>
        </ul>
      </section>
    </div>

    <AlertDialog :controller="confirm.controller">
      <AlertDialogBackdrop class="fixed inset-0 bg-bg/60" />
      <ConfirmContent v-slot="{ state }" class="fixed top-1/4 left-1/2 w-96 -translate-x-1/2 rounded-lg border border-line-strong bg-panel p-4 text-[13px] text-text shadow-lg">
        <AlertDialogTitle class="font-semibold">
          {{ t('transfers.unlinkTitle') }}
        </AlertDialogTitle>
        <AlertDialogDescription class="mt-1 text-muted">
          {{ t('transfers.unlinkText') }}
          <template v-if="state.payload?.generated">
            {{ t('transfers.unlinkGeneratedText') }}
          </template>
        </AlertDialogDescription>
        <div class="mt-3 flex justify-end gap-2">
          <AlertDialogClose :class="[ring, 'rounded-md border border-line-strong bg-panel px-2.5 py-1 font-semibold hover:bg-hover']">
            {{ t('common.cancel') }}
          </AlertDialogClose>
          <AlertDialogClose value="confirm" :class="[ring, 'rounded-md bg-acc px-2.5 py-1 font-semibold text-on-acc']">
            {{ t('transfers.unlink') }}
          </AlertDialogClose>
        </div>
      </ConfirmContent>
    </AlertDialog>
  </div>
</template>
