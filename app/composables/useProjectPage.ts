import type { Project } from '#shared/types'

/**
 * For pages under `/p/:projectId`: loads the project (the 404 page when it's missing or not yours)
 * and remembers the project as the last context.
 */
export async function useProjectPage() {
  // Composables go before the await: after it, the Nuxt instance is no longer available here.
  const route = useRoute()
  const { t } = useI18n()
  const lastContext = useLastContext()
  const projectId = computed(() => route.params.projectId as string)
  const { data: project, error } = await useFetch<Project>(() => `/api/projects/${projectId.value}`)
  if (error.value || !project.value) {
    const statusCode = error.value?.statusCode ?? 404
    throw createError({ statusCode, ...(statusCode === 404 && { statusMessage: t('error.projectNotFound') }), fatal: true })
  }
  lastContext.value = `/p/${projectId.value}`
  return { projectId, project: project as Ref<Project> }
}
