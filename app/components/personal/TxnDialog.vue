<script setup lang="ts">
/**
 * Creates a manual movement (`txn` null) on one of `accounts`, starting on `accountId` and dated `today`,
 * or edits date, amount, description and note of `txn` (its account is fixed). Emits `saved`.
 */
import { CircleAlertIcon } from '@lucide/vue'
import type { Account, Txn } from '#shared/personal-types'

const props = defineProps<{ txn: Txn | null, accounts: Account[], accountId: string, today: string }>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ saved: [] }>()
const { t } = useI18n()

// MoneyInput takes amounts without a sign: the direction is the segmented control.
const DIRECTIONS = ['out', 'in'] as const
const form = ref({ direction: 'out' as typeof DIRECTIONS[number], accountId: '', bookedOn: '', amountCents: null as number | null, description: '', note: '' })
const submitted = ref(false)
const error = ref('')
const pending = ref(false)

watch(open, (v) => {
  if (!v) return
  const x = props.txn
  form.value = {
    direction: (x?.amountCents ?? -1) < 0 ? 'out' : 'in',
    accountId: x?.accountId ?? props.accountId,
    bookedOn: x?.bookedOn ?? props.today,
    amountCents: x ? Math.abs(x.amountCents) : null,
    description: x?.description ?? '',
    note: x?.note ?? ''
  }
  submitted.value = false
  error.value = ''
}, { immediate: true })

const accountItems = computed(() => props.accounts.map(a => ({ value: a.id, label: a.name })))
// Same bounds as `txnInput` on the server.
const problems = computed(() => ({
  amount: !form.value.amountCents,
  date: !/^\d{4}-\d{2}-\d{2}$/.test(form.value.bookedOn),
  description: !form.value.description.trim()
}))

async function submit(e: Event) {
  submitted.value = true
  const invalidAmount = (e.target as HTMLFormElement).querySelector('[aria-invalid="true"]')
  if (pending.value || invalidAmount || Object.values(problems.value).some(Boolean)) return
  pending.value = true
  const { direction, accountId, bookedOn, amountCents, description, note } = form.value
  const body = { bookedOn, amountCents: amountCents! * (direction === 'out' ? -1 : 1), description: description.trim(), note: note.trim() }
  try {
    if (props.txn) await $fetch(`/api/transactions/${props.txn.id}`, { method: 'PATCH', body })
    else await $fetch('/api/transactions', { method: 'POST', body: { accountId, ...body } })
    open.value = false
    emit('saved')
  } catch (err) {
    const status = (err as { statusCode?: number }).statusCode
    error.value = t(status === 409 ? 'transactions.inTransfer' : status === 400 ? 'transactions.invalid' : 'transactions.saveFailed')
  } finally {
    pending.value = false
  }
}

const ring = 'outline-none focus-visible:ring-2 focus-visible:ring-acc'
const input = `${ring} rounded-md border border-line-strong bg-bg px-2 py-1.5 data-invalid:border-warn`
const warn = 'flex items-center gap-1.5 text-warn'
const seg = {
  root: 'relative inline-flex w-fit isolate rounded-md border border-line bg-panel p-0.5',
  indicator: 'absolute -z-10 rounded bg-hover top-(--segmented-control-indicator-top) left-(--segmented-control-indicator-left) w-(--segmented-control-indicator-width) h-(--segmented-control-indicator-height)',
  item: 'rounded border border-transparent px-3 py-1 text-muted outline-none focus-visible:ring-2 focus-visible:ring-acc data-[checked]:border-line-strong data-[checked]:font-semibold data-[checked]:text-text'
}
</script>

<template>
  <Dialog :open="open" @open-change="(v: boolean) => (open = v)">
    <DialogBackdrop class="fixed inset-0 bg-bg/60" />
    <DialogContent class="fixed top-[12%] left-1/2 w-md -translate-x-1/2 rounded-lg border border-line-strong bg-panel p-4 text-[13px] text-text shadow-lg">
      <form class="flex flex-col gap-3" novalidate @submit.prevent="submit">
        <div class="flex flex-col gap-1">
          <DialogTitle class="font-semibold">
            {{ t(txn ? 'transactions.edit' : 'transactions.new') }}
          </DialogTitle>
          <DialogDescription class="text-muted">
            {{ t('transactions.dialogDescription') }}
          </DialogDescription>
        </div>
        <div class="flex flex-wrap items-end gap-3">
          <SegmentedControl :class="seg.root" :value="form.direction" :aria-label="t('transactions.direction')" @value-change="(v: string | null) => v && (form.direction = v as typeof DIRECTIONS[number])">
            <SegmentedControlIndicator :class="seg.indicator" />
            <SegmentedControlItem v-for="d in DIRECTIONS" :key="d" :value="d" :class="seg.item">
              {{ t(d === 'out' ? 'transactions.outflow' : 'transactions.inflow') }}
            </SegmentedControlItem>
          </SegmentedControl>
          <Field v-if="!txn" class="flex grow flex-col gap-1">
            <FieldLabel class="text-muted">
              {{ t('transactions.account') }}
            </FieldLabel>
            <Select v-model:value="form.accountId" :items="accountItems">
              <SelectTrigger :class="[input, 'flex items-center justify-between gap-2 text-left']">
                <SelectValue />
              </SelectTrigger>
              <SelectContent class="min-w-(--anchor-width) rounded-md border border-line-strong bg-panel p-1 text-[13px] text-text shadow-lg">
                <SelectItem v-for="a in accountItems" :key="a.value" :value="a.value" class="cursor-default rounded px-2 py-1 data-highlighted:bg-hover data-selected:font-semibold">
                  {{ a.label }}
                </SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div class="flex flex-col gap-1">
            <MoneyInput v-model="form.amountCents" :label="t('transactions.amount')" name="amountCents" />
            <!-- MoneyInput flags text that isn't an amount; an empty or zero one is only wrong here. -->
            <p v-if="submitted && problems.amount" :class="warn">
              <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ t('transactions.amountRequired') }}
            </p>
          </div>
          <Field :invalid="(submitted && problems.date) || undefined" class="flex flex-col gap-1">
            <FieldLabel class="text-muted">
              {{ t('transactions.date') }}
            </FieldLabel>
            <Input v-model="form.bookedOn" type="date" name="bookedOn" :class="input" />
            <FieldError v-if="submitted && problems.date" :match="true" :class="warn">
              <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ t('transactions.dateRequired') }}
            </FieldError>
          </Field>
        </div>
        <Field :invalid="(submitted && problems.description) || undefined" class="flex flex-col gap-1">
          <FieldLabel class="text-muted">
            {{ t('transactions.description') }}
          </FieldLabel>
          <Input v-model="form.description" name="description" autocomplete="off" maxlength="500" :class="input" />
          <FieldError v-if="submitted && problems.description" :match="true" :class="warn">
            <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ t('transactions.descriptionRequired') }}
          </FieldError>
        </Field>
        <Field class="flex flex-col gap-1">
          <FieldLabel class="text-muted">
            {{ t('transactions.note') }}
          </FieldLabel>
          <Input v-model="form.note" name="note" autocomplete="off" maxlength="500" :class="input" />
        </Field>
        <p v-if="error" role="alert" :class="warn">
          <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ error }}
        </p>
        <div class="flex justify-end gap-2">
          <DialogClose type="button" :class="[ring, 'rounded-md border border-line-strong bg-panel px-2.5 py-1 font-semibold hover:bg-hover']">
            {{ t('common.cancel') }}
          </DialogClose>
          <Button type="submit" :disabled="pending" :class="[ring, 'rounded-md bg-acc px-2.5 py-1 font-semibold text-on-acc focus-visible:ring-offset-2 focus-visible:ring-offset-panel disabled:opacity-60']">
            {{ t(txn ? 'transactions.save' : 'common.create') }}
          </Button>
        </div>
      </form>
    </DialogContent>
  </Dialog>
</template>
