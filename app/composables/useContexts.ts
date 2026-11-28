import type { ContextId, Project } from '#shared/types'

export function useContexts() {
  const route = useRoute()
  const { data: projects } = useFetch<Project[]>('/api/projects', { key: 'projects', default: () => [] })

  const contexts = computed(() => [
    { id: 'personal' as ContextId, label: 'Finanze personali', to: '/personal' },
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
