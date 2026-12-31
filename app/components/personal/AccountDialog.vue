<script setup lang="ts">
/**
 * Creates an account (`account` null) or edits name, kind and opening balance of one. The amount is what the bank
 * shows as available today (the opening balance is worked out from it) or, when editing, the opening balance itself.
 * Emits `saved` after the server accepted it.
 */
import { CircleAlertIcon } from '@lucide/vue'
import { Switch, SwitchThumb } from '@ui-sdk/vue/switch'
import { ACCOUNT_KINDS, type Account, type AccountKind } from '#shared/personal-types'
import { openingForAvailable } from '#shared/ledger'

const props = defineProps<{ account: Account | null }>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ saved: [] }>()
const { t } = useI18n()

// MoneyInput takes amounts without a sign: a debt (a card, a loan) is the switch.
const form = ref({ name: '', kind: 'checking' as AccountKind, basis: 'today' as 'today' | 'opening', amountCents: null as number | null, negative: false })
const submitted = ref(false)
const error = ref('')
const pending = ref(false)

watch(open, (v) => {
  if (!v) return
  const a = props.account
  form.value = { name: a?.name ?? '', kind: a?.kind ?? 'checking', basis: 'today', ...amountFor('today') }
  submitted.value = false
  error.value = ''
}, { immediate: true })

// MoneyInput takes no sign, so the amount is split into its size and the debt switch.
function amountFor(basis: 'today' | 'opening') {
  const cents = props.account ? (basis === 'today' ? props.account.availableCents : props.account.openingCents) : null
  return { amountCents: cents === null ? null : Math.abs(cents), negative: (cents ?? 0) < 0 }
}
function setBasis(basis: 'today' | 'opening') {
  form.value = { ...form.value, basis, ...amountFor(basis) }
}

// Same bounds as `accountInput` on the server.
const nameProblem = computed(() => {
  const n = form.value.name.trim()
  return !n ? 'accounts.nameRequired' : n.length > 60 ? 'accounts.nameTooLong' : ''
})

async function submit(e: Event) {
  submitted.value = true
  const invalidAmount = (e.target as HTMLFormElement).querySelector('[aria-invalid="true"]')
  if (pending.value || nameProblem.value || invalidAmount) return
  pending.value = true
  const { name, kind, basis, amountCents, negative } = form.value
  const cents = (amountCents ?? 0) * (negative ? -1 : 1)
  const openingCents = basis === 'opening' ? cents : openingForAvailable(props.account ?? { openingCents: 0, availableCents: 0 }, cents)
  const body = { name: name.trim(), kind, openingCents }
  try {
    if (props.account) await $fetch(`/api/accounts/${props.account.id}`, { method: 'PATCH', body })
    else await $fetch('/api/accounts', { method: 'POST', body })
    open.value = false
    emit('saved')
  } catch (err) {
    error.value = t((err as { statusCode?: number }).statusCode === 400 ? 'accounts.invalid' : 'accounts.saveFailed')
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
    <DialogContent class="fixed top-[12%] left-1/2 w-md -translate-x-1/2 rounded-lg border border-line-strong bg-panel p-4 text-sm text-text shadow-lg">
      <form class="flex flex-col gap-3" novalidate @submit.prevent="submit">
        <div class="flex flex-col gap-1">
          <DialogTitle class="font-semibold">
            {{ t(account ? 'accounts.edit' : 'accounts.new') }}
          </DialogTitle>
          <DialogDescription class="text-muted">
            {{ t(account ? 'accounts.dialogDescription' : 'accounts.newDescription') }}
          </DialogDescription>
        </div>
        <Field class="flex flex-col gap-1">
          <FieldLabel class="text-muted">
            {{ t('accounts.kind') }}
          </FieldLabel>
          <SegmentedControl :class="seg.root" :value="form.kind" @value-change="(v: string | null) => v && (form.kind = v as AccountKind)">
            <SegmentedControlIndicator :class="seg.indicator" />
            <SegmentedControlItem v-for="k in ACCOUNT_KINDS" :key="k" :value="k" :class="seg.item">
              {{ t(`accounts.kinds.${k}`) }}
            </SegmentedControlItem>
          </SegmentedControl>
        </Field>
        <Field :invalid="(submitted && !!nameProblem) || undefined" class="flex flex-col gap-1">
          <FieldLabel class="text-muted">
            {{ t('common.name') }}
          </FieldLabel>
          <Input v-model="form.name" name="name" autocomplete="off" :class="input" />
          <FieldError v-if="submitted && nameProblem" :match="true" :class="warn">
            <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ t(nameProblem) }}
          </FieldError>
        </Field>
        <SegmentedControl v-if="account" :aria-label="t('accounts.basis')" :class="seg.root" :value="form.basis" @value-change="(v: string | null) => v && setBasis(v as 'today' | 'opening')">
          <SegmentedControlIndicator :class="seg.indicator" />
          <SegmentedControlItem v-for="b in ['today', 'opening'] as const" :key="b" :value="b" :class="seg.item">
            {{ t(`accounts.bases.${b}`) }}
          </SegmentedControlItem>
        </SegmentedControl>
        <div class="flex flex-col gap-1">
          <MoneyInput v-model="form.amountCents" :label="t(form.basis === 'today' ? 'accounts.availableToday' : 'accounts.opening')" name="amountCents" />
          <p class="text-meta text-muted">
            {{ t(form.basis === 'today' ? 'accounts.availableTodayHint' : 'accounts.openingHint') }}
          </p>
        </div>
        <label class="flex items-center gap-2">
          <Switch
            :checked="form.negative"
            :class="[ring, 'inline-flex h-5 w-9 items-center rounded-full border border-line-strong bg-raise p-0.5 data-[checked]:bg-acc']"
            @checked-change="(v: boolean) => (form.negative = v)"
          >
            <SwitchThumb class="size-3.5 rounded-full bg-muted transition-transform data-[checked]:translate-x-4 data-[checked]:bg-on-acc" />
          </Switch>
          {{ t('accounts.negative') }}
        </label>
        <p v-if="error" role="alert" :class="warn">
          <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ error }}
        </p>
        <div class="flex justify-end gap-2">
          <DialogClose type="button" :class="[ring, 'rounded-md border border-line-strong bg-panel px-2.5 py-1 font-semibold hover:bg-hover']">
            {{ t('common.cancel') }}
          </DialogClose>
          <Button type="submit" :disabled="pending" :class="[ring, 'rounded-md bg-acc px-2.5 py-1 font-semibold text-on-acc focus-visible:ring-offset-2 focus-visible:ring-offset-panel disabled:opacity-60']">
            {{ t(account ? 'accounts.save' : 'common.create') }}
          </Button>
        </div>
      </form>
    </DialogContent>
  </Dialog>
</template>
