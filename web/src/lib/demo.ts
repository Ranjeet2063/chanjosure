import type { Role } from './accounts'
import type { DemoData, Trip } from './replay'

export type { DemoData, Proof, Trip } from './replay'

/** Refund for one wasted trip: one dollar. In the demo, 1 test XLM stands for 1 US dollar. */
export const REFUND = 1
/** As written in the contract. Screens show `t.clinic`. */
export const CLINIC_NAME = 'Demo health centre'

/** A slip this phone holds: only here is the code readable. */
export interface Slip {
  code: string
  trip: Trip
}
export interface Actions {
  setOffered(vaccines: string[]): void
  announce(available: string[], absent: string[]): void
  take(vaccines: string[], children: number): void
  markVaccinated(code: string): void
  markMissing(code: string, missing: string[]): void
  pay(code: string): void
  setCenterActive(active: boolean): void
  setAgentActive(active: boolean): void
  setDailyCap(cap: number): void
}
export interface ScreenProps {
  data: DemoData
  slips: Slip[]
  actions: Actions
  /** True while a transaction is on its way. */
  busy: boolean
}
export const ROLES: Role[] = ['parent', 'center', 'agent', 'funder']
