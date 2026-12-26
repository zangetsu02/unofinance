import type { InjectionKey, Ref } from 'vue'
import type { ProjectSummary, Resource } from '#shared/types'

export type ProjectData = { projectId: string, summary: ProjectSummary, resources: Resource[] }

// The project dashboard fetches once and provides this to every project widget.
export const projectDataKey: InjectionKey<Ref<ProjectData>> = Symbol('project-data')

export const useProjectData = () => inject(projectDataKey)!
