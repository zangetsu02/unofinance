<script setup lang="ts">
import { CircleAlertIcon } from '@lucide/vue'
import { safeRedirect } from '#shared/safe-redirect'

definePageMeta({ layout: 'bare' })
const { t } = useI18n()
useHead({ title: () => `${t('signIn.pageTitle')} · UnoFinance` })

const { signIn } = useAuth()
const route = useRoute()
const email = ref('')
const password = ref('')
const error = ref('')
const pending = ref(false)

async function submit() {
  error.value = ''
  pending.value = true
  try {
    await signIn(email.value, password.value)
    await navigateTo(safeRedirect(route.query.redirect))
  } catch (e) {
    const status = (e as { status?: number }).status
    error.value = status === 401 ? t('signIn.badCredentials') : status === 429 ? t('signIn.tooMany') : t('signIn.failed')
  } finally {
    pending.value = false
  }
}

const input = 'rounded-md border border-line-strong bg-bg px-2 py-1.5 outline-none focus-visible:ring-2 focus-visible:ring-acc'
</script>

<template>
  <main class="grid min-h-screen place-items-center px-4">
    <form class="flex w-full max-w-80 flex-col gap-3 rounded-lg border border-line bg-panel p-5" @submit.prevent="submit">
      <h1 class="text-base font-semibold">
        {{ t('signIn.title') }}
      </h1>
      <Field class="flex flex-col gap-1">
        <FieldLabel class="text-muted">
          {{ t('signIn.email') }}
        </FieldLabel>
        <Input v-model="email" type="email" name="email" autocomplete="username" required :class="input" />
      </Field>
      <Field class="flex flex-col gap-1">
        <FieldLabel class="text-muted">
          {{ t('signIn.password') }}
        </FieldLabel>
        <Input v-model="password" type="password" name="password" autocomplete="current-password" required :class="input" />
      </Field>
      <p v-if="error" role="alert" class="flex items-center gap-1.5 text-warn">
        <CircleAlertIcon aria-hidden="true" class="size-3.5 shrink-0" />{{ error }}
      </p>
      <Button type="submit" :disabled="pending" class="rounded-md bg-acc px-2.5 py-1.5 font-semibold text-on-acc outline-none focus-visible:ring-2 focus-visible:ring-acc focus-visible:ring-offset-2 focus-visible:ring-offset-panel disabled:opacity-60">
        {{ t('signIn.submit') }}
      </Button>
    </form>
  </main>
</template>
