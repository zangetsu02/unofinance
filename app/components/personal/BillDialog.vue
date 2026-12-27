<script setup lang="ts">
/**
 * Creates a bill (`bill` null) or edits every field of one. A new bill's match key comes from its name,
 * an edited bill keeps the one it has. Emits `saved` after the server accepted it.
 */
import { CheckIcon, ChevronDownIcon, CircleAlertIcon, XIcon } from '@lucide/vue'
import { Select, SelectClear, SelectContent, SelectItem, SelectItemIndicator, SelectTrigger, SelectValue } from '@ui-sdk/vue/select'
import { merchantKey, norm } from '#shared/ledger'
import { BILL_KINDS, type Account, type Bill, type Category } from '#shared/personal-types'

const props = defineProps<{ bill: Bill | null, accounts: Account[], categories: Category[], today: string }>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ saved: [] }>()
const { t } = useI18n()

const AMOUNT_MODES = ['fixed', 'average'] as const
const END_MODES = ['never', 'date', 'count'] as const
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

const blank = () => ({
  name: '', kind: 'bill' as Bill['kind'], amountCents: null as number | null, amountMode: 'fixed' as Bill['amountMode'], dueDay: '',
  accountId: props.accounts[0]?.id ?? '', categoryId: null as string | null, startOn: props.today,
  endMode: 'never' as Bill['endMode'], endOn: '', endCount: ''
})
const form = ref(blank())
const submitted = ref(false)
const error = ref('')
const pending = ref(false)

watch(open, (v) => {
  if (!v) return
  const b = props.bill
  form.value = b ? { ...b, dueDay: String(b.dueDay), endOn: b.endOn ?? '', endCount: b.endCount === null ? '' : String(b.endCount) } : blank()
  submitted.value = false
  error.value = ''
}, { immediate: true })

const accountItems = computed(() => props.accounts.map(a => ({ value: a.id, label: a.name })))
// Only categories of the bill's direction; a child reads "Parent › Child".
const categoryItems = computed(() => {
  const kind = form.value.kind === 'income' ? 'income' : 'expense'
  const name = (id: string | null) => props.categories.find(c => c.id === id)?.name
  return props.categories.filter(c => c.kind === kind).map(c => ({ value: c.id, label: c.parentId ? `${name(c.parentId)} › ${c.name}` : c.name }))
})
watch(categoryItems, items => !items.some(i => i.value === form.value.categoryId) && (form.value.categoryId = null))

const inRange = (s: string, max: number) => /^\d+$/.test(s.trim()) && Number(s) >= 1 && Number(s) <= max
// Same bounds as `billInput` on the server.
const problems = computed(() => {
  const f = form.value
  const name = f.name.trim()
  return {
    name: !name ? 'bills.nameRequired' : name.length > 500 ? 'bills.nameTooLong' : '',
    amount: !f.amountCents ? 'bills.amountRequired' : '',
    dueDay: inRange(f.dueDay, 31) ? '' : 'bills.dueDayInvalid',
    account: f.accountId ? '' : 'bills.accountRequired',
    startOn: ISO_DATE.test(f.startOn) ? '' : 'bills.dateRequired',
    endOn: f.endMode !== 'date' ? '' : !ISO_DATE.test(f.endOn) ? 'bills.dateRequired' : f.endOn < f.startOn ? 'bills.endOnInvalid' : '',
    endCount: f.endMode !== 'count' || inRange(f.endCount, 1200) ? '' : 'bills.endCountInvalid'
  }
})
const shown = (key: keyof typeof problems.value) => (submitted.value ? problems.value[key] : '')

async function submit(e: Event) {
  submitted.value = true
  const invalidAmount = (e.target as HTMLFormElement).querySelector('[aria-invalid="true"]')
  if (pending.value || invalidAmount || Object.values(problems.value).some(Boolean)) return
  pending.value = true
  const f = form.value
  const name = f.name.trim()
  const body = {
    name, kind: f.kind, amountCents: f.amountCents, amountMode: f.amountMode, dueDay: Number(f.dueDay), accountId: f.accountId,
    categoryId: f.categoryId, startOn: f.startOn, endMode: f.endMode,
    endOn: f.endMode === 'date' ? f.endOn : null, endCount: f.endMode === 'count' ? Number(f.endCount) : null
  }
  try {
    if (props.bill) await $fetch(`/api/bills/${props.bill.id}`, { method: 'PATCH', body })
    else await $fetch('/api/bills', { method: 'POST', body: { ...body, matchKey: merchantKey(name) || norm(name) } })
    open.value = false
    emit('saved')
  } catch (err) {
    error.value = t((err as { statusCode?: number }).statusCode === 400 ? 'bills.invalid' : 'bills.saveFailed')
  } finally {
    pending.value = false
  }
}

const ring = 'outline-none focus-visible:ring-2 focus-visible:ring-acc'
const input = `${ring} rounded-md border border-line-strong bg-bg px-2 py-1.5 data-invalid:border-warn`
const warn = 'flex items-center gap-1.5 text-warn'
const label = 'text-muted'
const seg = {
  root: 'relative inline-flex w-fit isolate rounded-md border border-line bg-panel p-0.5',
  indicator: 'absolute -z-10 rounded bg-hover top-(--segmented-control-indicator-top) left-(--segmented-control-indicator-left) w-(--segmented-control-indicator-width) h-(--segmented-control-indicator-height)',
  item: 'rounded border border-transparent px-2.5 py-1 text-muted outline-none focus-visible:ring-2 focus-visible:ring-acc data-[checked]:border-line-strong data-[checked]:font-semibold data-[checked]:text-text'
}
const select = {
  trigger: `${input} flex w-full items-center gap-2 text-left data-placeholder:text-muted`,
  content: 'max-h-(--available-height) min-w-(--anchor-width) overflow-auto rounded-md border border-line-strong bg-panel p-1 text-[13px] text-text shadow-lg',
  item: 'flex cursor-default items-center gap-2 rounded px-2 py-1 outline-none data-highlighted:bg-hover'
}
</script>

<template>
  <Dialog :open="open" @open-change="(v: boolean) => (open = v)">
    <DialogBackdrop class="fixed inset-0 bg-bg/60" />
    <DialogContent class="fixed top-[6%] left-1/2 max-h-[90vh] w-lg -translate-x-1/2 overflow-y-auto rounded-lg border border-line-strong bg-panel p-4 text-[13px] text-text shadow-lg">
      <form class="flex flex-col gap-3" novalidate @submit.prevent="submit">
        <div class="flex flex-col gap-1">
          <DialogTitle class="font-semibold">
            {{ t(bill ? 'bills.edit' : 'bills.new') }}
          </DialogTitle>
          <DialogDescription class="text-muted">
            {{ t('bills.dialogDescription') }}
          </DialogDescription>
        </div>
        <Field class="flex flex-col gap-1">
          <FieldLabel :class="label">
            {{ t('bills.kind') }}
          </FieldLabel>
          <SegmentedControl :class="seg.root" :value="form.kind" @value-change="(v: string | null) => v && (form.kind = v as Bill['kind'])">
            <SegmentedControlIndicator :class="seg.indicator" />
            <SegmentedControlItem v-for="k in BILL_KINDS" :key="k" :value="k" :class="seg.item">
              {{ t(`bills.kinds.${k}`) }}
            </SegmentedControlItem>
          </SegmentedControl>
        </Field>
        <Field :invalid="!!shown('name') || undefined" class="flex flex-col gap-1">
          <FieldLabel :class="label">
            {{ t('common.name') }}
          </FieldLabel>
          <Input v-model="form.name" name="name" autocomplete="off" :class="input" />
          <FieldError v-if="shown('name')" :match="true" :class="warn">
            <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ t(shown('name')) }}
          </FieldError>
        </Field>
        <div class="grid grid-cols-2 gap-3">
          <div class="flex flex-col gap-1">
            <MoneyInput v-model="form.amountCents" :label="t('bills.amount')" name="amountCents" />
            <p v-if="shown('amount')" :class="warn">
              <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ t(shown('amount')) }}
            </p>
          </div>
          <Field class="flex flex-col gap-1">
            <FieldLabel :class="label">
              {{ t('bills.amountMode') }}
            </FieldLabel>
            <SegmentedControl :class="seg.root" :value="form.amountMode" @value-change="(v: string | null) => v && (form.amountMode = v as Bill['amountMode'])">
              <SegmentedControlIndicator :class="seg.indicator" />
              <SegmentedControlItem v-for="m in AMOUNT_MODES" :key="m" :value="m" :class="seg.item">
                {{ t(`bills.amountModes.${m}`) }}
              </SegmentedControlItem>
            </SegmentedControl>
          </Field>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <Field :invalid="!!shown('dueDay') || undefined" class="flex flex-col gap-1">
            <FieldLabel :class="label">
              {{ t('bills.dueDay') }}
            </FieldLabel>
            <Input v-model="form.dueDay" type="number" inputmode="numeric" min="1" max="31" step="1" name="dueDay" :class="[input, 'num']" />
            <FieldError v-if="shown('dueDay')" :match="true" :class="warn">
              <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ t(shown('dueDay')) }}
            </FieldError>
          </Field>
          <Field :invalid="!!shown('startOn') || undefined" class="flex flex-col gap-1">
            <FieldLabel :class="label">
              {{ t('bills.startOn') }}
            </FieldLabel>
            <Input v-model="form.startOn" type="date" name="startOn" :class="input" />
            <FieldError v-if="shown('startOn')" :match="true" :class="warn">
              <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ t(shown('startOn')) }}
            </FieldError>
          </Field>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <Field :invalid="!!shown('account') || undefined" class="flex flex-col gap-1">
            <FieldLabel :class="label">
              {{ t('bills.account') }}
            </FieldLabel>
            <Select :items="accountItems" :value="form.accountId || null" @value-change="(v: string | null) => (form.accountId = v ?? '')">
              <SelectTrigger :class="select.trigger">
                <SelectValue class="truncate" />
                <ChevronDownIcon aria-hidden="true" class="ml-auto size-3.5 shrink-0 text-muted" />
              </SelectTrigger>
              <SelectContent :class="select.content">
                <SelectItem v-for="a in accountItems" :key="a.value" :value="a.value" :class="select.item">
                  {{ a.label }}
                  <SelectItemIndicator class="ml-auto">
                    <CheckIcon aria-hidden="true" class="size-3.5" />
                  </SelectItemIndicator>
                </SelectItem>
              </SelectContent>
            </Select>
            <FieldError v-if="shown('account')" :match="true" :class="warn">
              <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ t(shown('account')) }}
            </FieldError>
          </Field>
          <Field class="flex flex-col gap-1">
            <FieldLabel :class="label">
              {{ t('bills.category') }}
            </FieldLabel>
            <Select :items="categoryItems" :value="form.categoryId" :placeholder="t('bills.noCategory')" @value-change="(v: string | null) => (form.categoryId = v)">
              <div class="flex items-center gap-1">
                <SelectTrigger :class="select.trigger">
                  <SelectValue class="truncate" />
                  <ChevronDownIcon aria-hidden="true" class="ml-auto size-3.5 shrink-0 text-muted" />
                </SelectTrigger>
                <SelectClear :aria-label="t('bills.noCategory')" :class="[ring, 'grid size-7 shrink-0 place-items-center rounded-md text-muted hover:bg-hover hover:text-text']">
                  <XIcon aria-hidden="true" class="size-3.5" />
                </SelectClear>
              </div>
              <SelectContent :class="select.content">
                <SelectItem v-for="c in categoryItems" :key="c.value" :value="c.value" :class="select.item">
                  {{ c.label }}
                  <SelectItemIndicator class="ml-auto">
                    <CheckIcon aria-hidden="true" class="size-3.5" />
                  </SelectItemIndicator>
                </SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>
        <Field class="flex flex-col gap-1">
          <FieldLabel :class="label">
            {{ t('bills.end') }}
          </FieldLabel>
          <SegmentedControl :class="seg.root" :value="form.endMode" @value-change="(v: string | null) => v && (form.endMode = v as Bill['endMode'])">
            <SegmentedControlIndicator :class="seg.indicator" />
            <SegmentedControlItem v-for="m in END_MODES" :key="m" :value="m" :class="seg.item">
              {{ t(`bills.endModes.${m}`) }}
            </SegmentedControlItem>
          </SegmentedControl>
        </Field>
        <Field v-if="form.endMode === 'date'" :invalid="!!shown('endOn') || undefined" class="flex flex-col gap-1">
          <FieldLabel :class="label">
            {{ t('bills.endOn') }}
          </FieldLabel>
          <Input v-model="form.endOn" type="date" name="endOn" :class="[input, 'w-fit']" />
          <FieldError v-if="shown('endOn')" :match="true" :class="warn">
            <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ t(shown('endOn')) }}
          </FieldError>
        </Field>
        <Field v-if="form.endMode === 'count'" :invalid="!!shown('endCount') || undefined" class="flex flex-col gap-1">
          <FieldLabel :class="label">
            {{ t('bills.endCount') }}
          </FieldLabel>
          <Input v-model="form.endCount" type="number" inputmode="numeric" min="1" max="1200" step="1" name="endCount" :class="[input, 'num w-28']" />
          <FieldError v-if="shown('endCount')" :match="true" :class="warn">
            <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ t(shown('endCount')) }}
          </FieldError>
        </Field>
        <p v-if="error" role="alert" :class="warn">
          <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ error }}
        </p>
        <div class="flex justify-end gap-2">
          <DialogClose type="button" :class="[ring, 'rounded-md border border-line-strong bg-panel px-2.5 py-1 font-semibold hover:bg-hover']">
            {{ t('common.cancel') }}
          </DialogClose>
          <Button type="submit" :disabled="pending" :class="[ring, 'rounded-md bg-acc px-2.5 py-1 font-semibold text-on-acc focus-visible:ring-offset-2 focus-visible:ring-offset-panel disabled:opacity-60']">
            {{ t(bill ? 'bills.save' : 'common.create') }}
          </Button>
        </div>
      </form>
    </DialogContent>
  </Dialog>
</template>
