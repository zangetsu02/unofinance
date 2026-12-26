<script setup lang="ts">
/** Records a payment (a renewal) for `resource`, prefilled with its last amount and months and `today`. Emits `saved`. */
import { CircleAlertIcon } from '@lucide/vue'
import type { Resource } from '#shared/types'
import { paymentProblems, type PaymentDraft } from './PaymentFields.vue'

const props = defineProps<{ projectId: string, resource: Resource | null, today: string }>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ saved: [] }>()
const { t } = useI18n()

const draft = ref<PaymentDraft>({ amountCents: null, paidOn: '', months: null })
const submitted = ref(false)
const error = ref('')
const pending = ref(false)

watch(open, (v) => {
  if (!v) return
  const last = props.resource?.payments[0]
  draft.value = { amountCents: last?.amountCents ?? null, paidOn: props.today, months: last?.months ?? 12 }
  submitted.value = false
  error.value = ''
}, { immediate: true })

async function submit() {
  submitted.value = true
  if (pending.value || !props.resource || Object.values(paymentProblems(draft.value)).some(Boolean)) return
  pending.value = true
  try {
    await $fetch(`/api/projects/${props.projectId}/resources/${props.resource.id}/payments`, { method: 'POST', body: draft.value })
    open.value = false
    emit('saved')
  } catch (e) {
    error.value = t((e as { statusCode?: number }).statusCode === 400 ? 'resources.invalid' : 'resources.saveFailed')
  } finally {
    pending.value = false
  }
}

const ring = 'outline-none focus-visible:ring-2 focus-visible:ring-acc'
</script>

<template>
  <Dialog :open="open" @open-change="(v: boolean) => (open = v)">
    <DialogBackdrop class="fixed inset-0 bg-bg/60" />
    <DialogContent class="fixed top-1/4 left-1/2 w-md -translate-x-1/2 rounded-lg border border-line-strong bg-panel p-4 text-[13px] text-text shadow-lg">
      <form class="flex flex-col gap-3" novalidate @submit.prevent="submit">
        <div class="flex flex-col gap-1">
          <DialogTitle class="font-semibold">
            {{ t('resources.renewTitle', { name: resource?.name ?? '' }) }}
          </DialogTitle>
          <DialogDescription class="text-muted">
            {{ t('resources.renewDescription') }}
          </DialogDescription>
        </div>
        <ProjectsPaymentFields v-model="draft" :show-errors="submitted" />
        <p v-if="error" role="alert" class="flex items-center gap-1.5 text-warn">
          <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ error }}
        </p>
        <div class="flex justify-end gap-2">
          <DialogClose type="button" :class="[ring, 'rounded-md border border-line-strong bg-panel px-2.5 py-1 font-semibold hover:bg-hover']">
            {{ t('common.cancel') }}
          </DialogClose>
          <Button type="submit" :disabled="pending" :class="[ring, 'rounded-md bg-acc px-2.5 py-1 font-semibold text-on-acc focus-visible:ring-offset-2 focus-visible:ring-offset-panel disabled:opacity-60']">
            {{ t('resources.savePayment') }}
          </Button>
        </div>
      </form>
    </DialogContent>
  </Dialog>
</template>
