import type { ContextId, Project } from '#shared/types'

// Path of the last opened context, so "/" can reopen it.
export const useLastContext = () => useCookie<string | null>('uf-last-context', { maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' })

export function useContexts() {
  const route = useRoute()
  const { t } = useI18n()
  const last = useLastContext()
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

  async function renameProject(id: string, name: string) {
    const project = await $fetch<Project>(`/api/projects/${id}`, { method: 'PATCH', body: { name } })
    projects.value = projects.value.map(p => (p.id === id ? project : p))
    return project
  }

  // Standing in the deleted project, or about to reopen it from "/", lands on /personal instead of a 404.
  async function deleteProject(id: string) {
    const path = `/p/${id}`
    // Typed as plain string: the template type `/api/projects/${string}` also matches GET-only `overview`.
    const url: string = `/api/projects/${id}`
    await $fetch(url, { method: 'DELETE' })
    projects.value = projects.value.filter(p => p.id !== id)
    const here = route.path === path || route.path.startsWith(`${path}/`)
    const wasLast = last.value === path
    if (wasLast) last.value = null
    if (here || wasLast) await navigateTo('/personal')
  }

  return { contexts, current, createProject, renameProject, deleteProject }
}
