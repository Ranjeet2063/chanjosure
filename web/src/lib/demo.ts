import type { Label } from '../i18n'
import type { CodeState, StockInfo } from './trip'

export const VACCINES = ['bcg', 'polio', 'penta', 'measles']

/** Fixed refund for one wasted trip, in test XLM. */
export const REFUND = 10
/** As written in the contract. Screens show `t.clinic`. */
export const CLINIC_NAME = 'Demo health centre'

/** A guarantee slip, as the caregiver would write it on paper. */
export interface Slip {
  code: string
  vaccine: string
  state: CodeState
  /** Milliseconds since 1970. */
  deadline: number
}
export interface Proof {
  label: Label
  txHash?: string
}
export interface DemoData {
  stock: Record<string, StockInfo>
  funds: { balance: number; reserved: number }
  record: { kept: number; broken: number }
  slips: Slip[]
}
export interface Actions {
  announce(vaccine: string, available: boolean): void
  take(vaccine: string): void
  markVaccinated(code: string): void
  markNoVaccine(code: string): void
  pay(code: string): void
}
export interface ScreenProps {
  data: DemoData
  actions: Actions
  /** True while a transaction is on its way. */
  busy: boolean
}
