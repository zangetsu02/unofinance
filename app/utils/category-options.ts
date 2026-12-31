import type { Category } from '#shared/personal-types'

export type CategoryBranch = { parent: Category, children: Category[] }

const byName = (a: Category, b: Category) => a.name.localeCompare(b.name)

/** Categories grouped by kind (`kinds` order), each parent followed by its children, both by name. A child whose parent is missing stands alone. */
export function categoryTree(categories: Category[], kinds: Category['kind'][] = ['expense', 'income']): { kind: Category['kind'], branches: CategoryBranch[] }[] {
  const ids = new Set(categories.map(c => c.id))
  return kinds.map(kind => ({
    kind,
    branches: categories.filter(c => c.kind === kind && (!c.parentId || !ids.has(c.parentId))).sort(byName)
      .map(parent => ({ parent, children: categories.filter(c => c.parentId === parent.id).sort(byName) }))
  })).filter(g => g.branches.length)
}

/** Select items in tree order, labelled with the full path ("Home › Utilities") so typeahead and the trigger name the parent too. */
export const categorySelectItems = (categories: Category[]) => categoryTree(categories).flatMap(g => g.branches.flatMap(({ parent, children }) => [
  { value: parent.id, label: parent.name },
  ...children.map(c => ({ value: c.id, label: `${parent.name} › ${c.name}` }))
]))
