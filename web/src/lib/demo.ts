import type { CodeState, StockInfo } from './trip'

export const VACCINES = [
  { id: 'bcg', name: 'BCG' },
  { id: 'polio', name: 'Polio' },
  { id: 'penta', name: 'Penta (5 in 1)' },
  { id: 'measles', name: 'Measles' },
] as const
export const vaccineName = (id: string): string => VACCINES.find((v) => v.id === id)?.name ?? id

/** Fixed refund for one wasted trip, in test XLM. */
export const REFUND = 10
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
  label: string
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
