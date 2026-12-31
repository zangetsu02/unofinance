<script setup lang="ts">
import type { PersonalSummary } from '~/composables/usePersonalData'

useLastContext().value = '/personal'
const { t } = useI18n()
useHead({ title: () => `${t('common.personalFinance')} · UnoFinance` })
// One request for the whole dashboard; the widgets read it through personalDataKey.
const { data: summary, error } = await useFetch<PersonalSummary>('/api/personal/summary')
if (error.value || !summary.value) throw createError({ statusCode: error.value?.statusCode ?? 500, fatal: true })
provide(personalDataKey, computed(() => summary.value!))
const editing = ref(false)
// With no account nothing else on the dashboard can fill: lead with the three steps that get it going.
const firstRun = computed(() => !summary.value!.accounts.length)
const accountOpen = ref(false)
const steps = ['account', 'import', 'review'] as const
</script>

<template>
  <div>
    <AppHeader :page="t('common.dashboard')">
      <DashboardEditButton v-model="editing" />
    </AppHeader>
    <section v-if="firstRun" class="card mx-5 mt-5 flex flex-col gap-4 p-5">
      <div>
        <h2 class="text-section">
          {{ t('onboarding.title') }}
        </h2>
        <p class="text-muted">
          {{ t('onboarding.lead') }}
        </p>
      </div>
      <ol class="grid gap-3 md:grid-cols-3">
        <li v-for="(s, i) in steps" :key="s" class="flex flex-col gap-2 rounded-lg border border-line p-4">
          <span class="grid size-7 place-items-center rounded-full bg-raise font-semibold">{{ i + 1 }}</span>
          <span class="font-medium">{{ t(`onboarding.steps.${s}.title`) }}</span>
          <span class="text-muted">{{ t(`onboarding.steps.${s}.text`) }}</span>
          <Button v-if="s === 'account'" class="mt-auto w-fit rounded-lg bg-acc px-3 py-1.5 font-semibold text-on-acc outline-none focus-visible:ring-2 focus-visible:ring-acc focus-visible:ring-offset-2 focus-visible:ring-offset-panel" @click="accountOpen = true">
            {{ t(`onboarding.steps.${s}.action`) }}
          </Button>
        </li>
      </ol>
    </section>
    <DashboardGrid context="personal" kind="personal" :editing="editing" />
    <PersonalAccountDialog v-model:open="accountOpen" :account="null" @saved="refreshNuxtData()" />
  </div>
</template>
