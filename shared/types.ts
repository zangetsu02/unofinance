export type Project = { id: string, name: string, createdAt: string }
export type ContextId = 'personal' | `project:${string}`
