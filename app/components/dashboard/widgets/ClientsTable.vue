<script setup lang="ts">
const { t } = useI18n()
const data = useProjectData()
const rows = computed(() => [...data.value.summary.year.clients].sort((a, b) => b.totalCents - a.totalCents))
</script>

<template>
  <section class="overflow-hidden rounded-lg border border-line bg-panel">
    <h2 class="flex items-center gap-2 border-b border-line px-3.5 py-2.5 text-xs font-semibold text-muted">
      {{ t('widgets.clients-table') }}
      <NuxtLink :to="`/p/${data.projectId}/clients`" class="ml-auto rounded font-normal text-faint outline-none hover:text-text focus-visible:ring-2 focus-visible:ring-acc">
        {{ t('projectWidgets.allClients') }}
      </NuxtLink>
    </h2>
    <p v-if="!rows.length" class="px-3.5 py-3 text-muted">
      {{ t('projectWidgets.noClients') }}
    </p>
    <table v-else class="w-full border-collapse">
      <thead>
        <tr class="text-left text-[11.5px] text-faint">
          <th class="px-3.5 py-1.5 font-medium">
            {{ t('projectWidgets.client') }}
          </th>
          <th class="px-3.5 py-1.5 text-right font-medium">
            {{ t('projectWidgets.oneOff') }}
          </th>
          <th class="px-3.5 py-1.5 text-right font-medium">
            {{ t('projectWidgets.fees') }}
          </th>
          <th class="px-3.5 py-1.5 text-right font-medium">
            {{ data.summary.year.year }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="c in rows" :key="c.clientId" class="border-t border-line">
          <td class="px-3.5 py-2">
            {{ c.name }}
          </td>
          <td class="px-3.5 py-2 text-right">
            <MoneyAmount :cents="c.oneOffCents" />
          </td>
          <td class="px-3.5 py-2 text-right">
            <MoneyAmount :cents="c.feesCents" />
          </td>
          <td class="px-3.5 py-2 text-right font-semibold">
            <MoneyAmount :cents="c.totalCents" />
          </td>
        </tr>
      </tbody>
    </table>
  </section>
</template>
