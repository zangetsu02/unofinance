import { describe, expect, it } from 'vitest'
import { normalizeLayout, WIDGETS } from '../../shared/widgets'

describe('normalizeLayout', () => {
  it('keeps saved order, drops unknown ids, appends missing widgets as visible', () => {
    expect(normalizeLayout('project', [{ id: 'resources', visible: false }, { id: 'gone', visible: true }])).toEqual([
      { id: 'resources', visible: false },
      { id: 'project-kpis', visible: true },
      { id: 'clients-table', visible: true },
      { id: 'renewals', visible: true }
    ])
  })

  it('shows every widget in catalog order when nothing is saved', () => {
    expect(normalizeLayout('personal', null)).toEqual(WIDGETS.personal.map(w => ({ id: w.id, visible: true })))
    expect(WIDGETS.personal).toHaveLength(6)
  })

  it('ignores duplicate saved ids', () => {
    expect(normalizeLayout('project', [{ id: 'renewals', visible: false }, { id: 'renewals', visible: true }]).filter(w => w.id === 'renewals')).toEqual([{ id: 'renewals', visible: false }])
  })
})
