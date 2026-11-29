import type { ContextId, Project } from '#shared/types'

// Path of the last opened context, so "/" can reopen it.
export const useLastContext = () => useCookie<string | null>('uf-last-context', { maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' })

export function useContexts() {
  const route = useRoute()
  const { t } = useI18n()
  const { data: projects } = useFetch<Project[]>('/api/projects', { key: 'projects', default: () => [] })

  const contexts = computed(() => [
    { id: 'personal' as ContextId, label: t('common.personalFinance'), to: '/personal' },
    ...projects.value.map(p => ({ id: `project:${p.id}` as ContextId, label: p.name, to: `/p/${p.id}` }))
  ])

  const current = computed<ContextId>(() => {
    const id = route.params.projectId
    return typeof id === 'string' ? `project:${id}` : 'personal'
  })

  async function createProject(name: string) {
    const project = await $fetch<Project>('/api/projects', { method: 'POST', body: { name } })
    projects.value = [...projects.value, project]
    return project
  }

  return { contexts, current, createProject }
}
