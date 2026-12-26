<script setup lang="ts">
/**
 * Creates a resource (`resource` null), with an optional first payment, or edits kind, name and provider of one.
 * Emits `saved` after the server accepted it.
 */
import { CircleAlertIcon } from '@lucide/vue'
import { Switch, SwitchThumb } from '@ui-sdk/vue/switch'
import { RESOURCE_KINDS, type Resource, type ResourceKind } from '#shared/types'
import { paymentProblems, type PaymentDraft } from './PaymentFields.vue'

const props = defineProps<{ projectId: string, resource: Resource | null, today: string }>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ saved: [] }>()
const { t } = useI18n()

const form = ref({ kind: 'vps' as ResourceKind, name: '', provider: '' })
const withPayment = ref(true)
const payment = ref<PaymentDraft>({ amountCents: null, paidOn: '', months: 12 })
const submitted = ref(false)
const error = ref('')
const pending = ref(false)

watch(open, (v) => {
  if (!v) return
  const r = props.resource
  form.value = { kind: r?.kind ?? 'vps', name: r?.name ?? '', provider: r?.provider ?? '' }
  withPayment.value = true
  payment.value = { amountCents: null, paidOn: props.today, months: 12 }
  submitted.value = false
  error.value = ''
}, { immediate: true })

// Same bounds as `resourceInput` on the server.
const nameProblem = computed(() => {
  const n = form.value.name.trim()
  return !n ? 'resources.nameRequired' : n.length > 80 ? 'resources.nameTooLong' : ''
})
const providerProblem = computed(() => form.value.provider.length > 500)

async function submit() {
  submitted.value = true
  const payNow = !props.resource && withPayment.value
  if (pending.value || nameProblem.value || providerProblem.value || (payNow && Object.values(paymentProblems(payment.value)).some(Boolean))) return
  pending.value = true
  const body = { ...form.value, name: form.value.name.trim(), deactivatedOn: props.resource?.deactivatedOn ?? null }
  const base = `/api/projects/${props.projectId}/resources`
  try {
    if (props.resource) await $fetch(`${base}/${props.resource.id}`, { method: 'PATCH', body })
    else await $fetch(base, { method: 'POST', body: payNow ? { ...body, firstPayment: payment.value } : body })
    open.value = false
    emit('saved')
  } catch (e) {
    error.value = t((e as { statusCode?: number }).statusCode === 400 ? 'resources.invalid' : 'resources.saveFailed')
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
            {{ t(resource ? 'resources.editTitle' : 'resources.new') }}
          </DialogTitle>
          <DialogDescription class="text-muted">
            {{ t('resources.description') }}
          </DialogDescription>
        </div>
        <Field class="flex flex-col gap-1">
          <FieldLabel class="text-muted">
            {{ t('resources.kind') }}
          </FieldLabel>
          <SegmentedControl :class="seg.root" :value="form.kind" @value-change="(v: string | null) => v && (form.kind = v as ResourceKind)">
            <SegmentedControlIndicator :class="seg.indicator" />
            <SegmentedControlItem v-for="k in RESOURCE_KINDS" :key="k" :value="k" :class="seg.item">
              {{ t(`resources.kinds.${k}`) }}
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
        <Field :invalid="providerProblem || undefined" class="flex flex-col gap-1">
          <FieldLabel class="text-muted">
            {{ t('resources.provider') }}
          </FieldLabel>
          <Input v-model="form.provider" name="provider" autocomplete="off" :class="input" />
          <FieldError v-if="providerProblem" :match="true" :class="warn">
            <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ t('resources.providerTooLong') }}
          </FieldError>
        </Field>
        <template v-if="!resource">
          <label class="flex items-center gap-2">
            <Switch
              :checked="withPayment"
              :class="[ring, 'inline-flex h-5 w-9 items-center rounded-full border border-line-strong bg-raise p-0.5 data-[checked]:bg-acc']"
              @checked-change="(v: boolean) => (withPayment = v)"
            >
              <SwitchThumb class="size-3.5 rounded-full bg-muted transition-transform data-[checked]:translate-x-4 data-[checked]:bg-on-acc" />
            </Switch>
            {{ t('resources.firstPayment') }}
          </label>
          <ProjectsPaymentFields v-if="withPayment" v-model="payment" :show-errors="submitted" />
        </template>
        <p v-if="error" role="alert" :class="warn">
          <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ error }}
        </p>
        <div class="flex justify-end gap-2">
          <DialogClose type="button" :class="[ring, 'rounded-md border border-line-strong bg-panel px-2.5 py-1 font-semibold hover:bg-hover']">
            {{ t('common.cancel') }}
          </DialogClose>
          <Button type="submit" :disabled="pending" :class="[ring, 'rounded-md bg-acc px-2.5 py-1 font-semibold text-on-acc focus-visible:ring-offset-2 focus-visible:ring-offset-panel disabled:opacity-60']">
            {{ t(resource ? 'resources.save' : 'common.create') }}
          </Button>
        </div>
      </form>
    </DialogContent>
  </Dialog>
</template>
