import { monthOf } from '#shared/project-math'
import type { Txn } from '#shared/personal-types'

/** This month's uncategorized movements. Pages that change categories refresh the 'needs-review' key themselves. */
export function useNeedsReview() {
  const today = useToday()
  const route = useRoute()
  const query = computed(() => ({ month: monthOf(today.value), uncategorized: '1' }))
  const { data, refresh } = useFetch<Txn[]>('/api/transactions', { key: 'needs-review', query, default: () => [] })
  watch(() => route.path, () => refresh())
  return computed(() => data.value.length)
}
