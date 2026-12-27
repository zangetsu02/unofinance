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
</script>

<template>
  <div>
    <AppHeader :context="t('common.personalFinance')" :page="t('common.dashboard')">
      <DashboardEditButton v-model="editing" />
    </AppHeader>
    <DashboardGrid context="personal" kind="personal" :editing="editing" />
  </div>
</template>
