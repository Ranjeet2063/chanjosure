import type { StockInfo } from './trip'

/** Routine schedule, 0 to 15 months: https://www.unicef.org/drcongo/calendrier-vaccinal-enfants-rdc */
export const APPOINTMENTS = [
  { id: 'birth', vaccines: ['bcg', 'opv'] },
  { id: 'w6', vaccines: ['opv', 'penta', 'pneumo', 'rota'] },
  { id: 'w10', vaccines: ['opv', 'penta', 'pneumo', 'rota'] },
  { id: 'w14', vaccines: ['opv', 'ipv', 'penta', 'pneumo', 'rota'] },
  { id: 'm6', vaccines: ['malaria'] },
  { id: 'm7', vaccines: ['malaria'] },
  { id: 'm8', vaccines: ['malaria'] },
  { id: 'm9', vaccines: ['ipv', 'mr', 'yellow_fever'] },
  { id: 'm15', vaccines: ['mr', 'malaria'] },
] as const
export const SCHEDULE_URL = 'https://www.unicef.org/drcongo/calendrier-vaccinal-enfants-rdc'

export const ROUTINE: string[] = [...new Set(APPOINTMENTS.flatMap((a): readonly string[] => a.vaccines))]
/** Given during campaigns, not at a fixed age. */
export const CAMPAIGNS = ['cholera', 'mpox']
/** Malaria reaches provinces one after the other, so each clinic adds it itself. */
export const DEFAULT_OFFERED = ROUTINE.filter((v) => v !== 'malaria')
export const MAX_CHILDREN = 5

export interface TripPlan {
  /** There today: the code guarantees these. */
  covered: string[]
  missing: string[]
  unconfirmed: string[]
  /** Not given by this clinic. */
  notOffered: string[]
}

/** What a family can count on today. Each reason is an appointment or a campaign vaccine. */
export function planTrip(reasons: string[], stock: Record<string, StockInfo>): TripPlan {
  const wanted = new Set(reasons.flatMap((r): readonly string[] => APPOINTMENTS.find((a) => a.id === r)?.vaccines ?? [r]))
  const plan: TripPlan = { covered: [], missing: [], unconfirmed: [], notOffered: [] }
  for (const id of wanted) {
    const state = stock[id]?.state
    const list = { Available: plan.covered, Absent: plan.missing, Unconfirmed: plan.unconfirmed, NotOffered: plan.notOffered }
    list[state ?? 'NotOffered'].push(id)
  }
  return plan
}

/** A typed vaccine name, as the contract can store it. */
export const vaccineId = (name: string): string =>
  name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 32)
