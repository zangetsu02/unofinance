import type { InjectionKey, Ref } from 'vue'
import type { billsView } from '#shared/bills'
import type { Account, Jar, MonthReport, TrendPoint } from '#shared/personal-types'

/** What `GET /api/personal/summary` returns. */
export type PersonalSummary = { today: string, accounts: Account[], jars: Jar[], month: MonthReport, trend: TrendPoint[], bills: ReturnType<typeof billsView> }

// The personal dashboard fetches once and provides this to every personal widget.
export const personalDataKey: InjectionKey<Ref<PersonalSummary>> = Symbol('personal-data')

export const usePersonalData = () => inject(personalDataKey)!
