<script setup lang="ts">
useLastContext().value = '/personal'
useHead({ title: 'Finanze personali · UnoFinance' })
const editing = ref(false)
</script>

<template>
  <div>
    <AppHeader context="Finanze personali" page="Dashboard">
      <DashboardEditButton v-model="editing" />
    </AppHeader>
    <DashboardGrid context="personal" kind="personal" :editing="editing" />
  </div>
</template>
