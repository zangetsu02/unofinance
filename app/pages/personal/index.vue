<script setup lang="ts">
useLastContext().value = '/personal'
const { t } = useI18n()
useHead({ title: () => `${t('common.personalFinance')} · UnoFinance` })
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
