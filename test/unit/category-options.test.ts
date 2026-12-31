import { describe, expect, it } from 'vitest'
import type { Category } from '../../shared/personal-types'
import { categorySelectItems, categoryTree } from '../../app/utils/category-options'

const cat = (id: string, name: string, kind: Category['kind'] = 'expense', parentId: string | null = null): Category =>
  ({ id, name, kind, parentId, color: 'slate', icon: 'tag' })

describe('category options', () => {
  const categories = [cat('s', 'Stipendio', 'income'), cat('b', 'Bollette', 'expense', 'c'), cat('c', 'Casa'), cat('a', 'Altro'), cat('m', 'Manutenzione', 'expense', 'c')]

  it('groups by kind, parents and children by name', () => {
    expect(categoryTree(categories).map(g => [g.kind, g.branches.map(b => [b.parent.id, b.children.map(c => c.id)])])).toEqual([
      ['expense', [['a', []], ['c', ['b', 'm']]]],
      ['income', [['s', []]]]
    ])
    expect(categoryTree(categories, ['income', 'expense'])[0]!.kind).toBe('income')
  })

  it('keeps a child whose parent is filtered out as its own branch', () => {
    expect(categoryTree([cat('b', 'Bollette', 'expense', 'c')])[0]!.branches[0]!.parent.id).toBe('b')
  })

  it('labels children with the full path in tree order', () => {
    expect(categorySelectItems(categories).map(i => i.label)).toEqual(['Altro', 'Casa', 'Casa › Bollette', 'Casa › Manutenzione', 'Stipendio'])
  })
})
