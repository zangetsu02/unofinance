/**
 * Keyboard for a list page: `c` runs `onCreate`, `j`/`k` and ArrowDown/ArrowUp move the highlighted row,
 * `Enter` runs `onOpen(id)` and `e` runs `onEdit(id)` on it. Inactive while a dialog is open or while typing.
 * Returns `highlighted`, the index into `items` (-1 = none); render the row at that index as highlighted
 * (for example `data-highlighted`), and set it yourself on hover or click if you like. It stays in range when `items` changes.
 *
 * @example
 * const { highlighted } = useListShortcuts({ onCreate: openNew, items: clients, onOpen: id => edit(id), onEdit: id => edit(id) })
 */
export function useListShortcuts(opts: { onCreate: () => void, items: Ref<{ id: string }[]>, onOpen: (id: string) => void, onEdit: (id: string) => void }) {
  const highlighted = ref(-1)
  watch(() => opts.items.value.length, n => (highlighted.value = Math.min(highlighted.value, n - 1)))
  const move = (by: number) => {
    const n = opts.items.value.length
    if (n) highlighted.value = highlighted.value < 0 ? 0 : Math.min(n - 1, Math.max(0, highlighted.value + by))
  }
  const withId = (fn: (id: string) => void) => () => {
    const item = opts.items.value[highlighted.value]
    if (item) fn(item.id)
  }
  const down = () => move(1)
  const up = () => move(-1)
  useShortcuts({ c: opts.onCreate, j: down, k: up, ArrowDown: down, ArrowUp: up, Enter: withId(opts.onOpen), e: withId(opts.onEdit) })
  return { highlighted }
}
