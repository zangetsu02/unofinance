import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'

const press = (key: string, target: EventTarget = document.body) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))

describe('useListShortcuts', () => {
  it('creates, moves, opens and edits, and leaves g c to the layout', async () => {
    const calls: string[] = []
    const items = ref([{ id: 'a' }, { id: 'b' }])
    let highlighted!: Ref<number>
    const Layout = defineComponent({ setup: () => (useShortcuts({ 'g c': () => calls.push('clients') }), () => h('div')) })
    const List = defineComponent({
      setup() {
        ;({ highlighted } = useListShortcuts({ items, onCreate: () => calls.push('create'), onOpen: id => calls.push(`open ${id}`), onEdit: id => calls.push(`edit ${id}`) }))
        return () => h('div')
      }
    })
    // A page mounts before its layout, so its listener would come first without the shared matcher.
    const list = await mountSuspended(List, { attachTo: document.body })
    const layout = await mountSuspended(Layout, { attachTo: document.body })

    press('Enter')
    expect(calls).toEqual([])
    press('c')
    press('g')
    press('c')
    expect(calls).toEqual(['create', 'clients'])

    press('j')
    press('j')
    press('j')
    expect(highlighted.value).toBe(1)
    press('k')
    press('Enter')
    press('ArrowDown')
    press('e')
    expect(calls.slice(2)).toEqual(['open a', 'edit b'])

    items.value = [{ id: 'a' }]
    await nextTick()
    expect(highlighted.value).toBe(0)

    // A dialog owns the keyboard; a focused button keeps Enter.
    const dialog = document.createElement('div')
    dialog.setAttribute('role', 'dialog')
    dialog.setAttribute('data-open', '')
    document.body.append(dialog)
    press('c')
    dialog.setAttribute('role', 'alertdialog')
    press('c')
    dialog.remove()
    const button = document.body.appendChild(document.createElement('button'))
    press('Enter', button)
    expect(calls).toHaveLength(4)

    list.unmount()
    press('c')
    expect(calls).toHaveLength(4)
    press('g')
    press('c')
    await vi.waitFor(() => expect(calls.at(-1)).toBe('clients'))
    layout.unmount()
    button.remove()
  })
})
