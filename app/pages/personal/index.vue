<script setup lang="ts">
useCookie('uf-last-context').value = '/personal'
useHead({ title: 'Finanze personali · UnoFinance' })
</script>

<template>
  <AppHeader context="Finanze personali" page="Dashboard" />
</template>
