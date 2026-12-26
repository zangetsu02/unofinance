<script setup lang="ts">
import { monthOf, resourceCostIn } from '#shared/project-math'

const { t } = useI18n()
const data = useProjectData()
// Active = not yet deactivated today, the same rule as renewals.
const rows = computed(() => {
  const { today } = data.value.summary
  return data.value.resources
    .filter(r => r.deactivatedOn === null || r.deactivatedOn > today)
    .map(r => ({ ...r, monthCents: resourceCostIn(r, monthOf(today)) }))
})
</script>

<template>
  <section class="overflow-hidden rounded-lg border border-line bg-panel">
    <h2 class="flex items-center gap-2 border-b border-line px-3.5 py-2.5 text-xs font-semibold text-muted">
      {{ t('widgets.resources') }}
      <span class="font-normal text-faint">{{ t('projectWidgets.perMonth') }}</span>
      <NuxtLink :to="`/p/${data.projectId}/resources`" class="ml-auto rounded font-normal text-faint outline-none hover:text-text focus-visible:ring-2 focus-visible:ring-acc">
        {{ t('projectWidgets.allResources') }}
      </NuxtLink>
    </h2>
    <p v-if="!rows.length" class="px-3.5 py-3 text-muted">
      {{ t('projectWidgets.noResources') }}
    </p>
    <ul v-else>
      <li v-for="r in rows" :key="r.id" class="flex items-center gap-2.5 border-t border-line px-3.5 py-2 first:border-t-0">
        <div class="min-w-0 flex-1">
          <div class="truncate">
            {{ r.name }}
          </div>
          <div v-if="r.provider" class="truncate text-xs text-faint">
            {{ r.provider }}
          </div>
        </div>
        <MoneyAmount :cents="r.monthCents" />
      </li>
    </ul>
  </section>
</template>
