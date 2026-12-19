import type { Role } from './accounts'
import type { CodeState, StockInfo } from './trip'

export type Step = 'announce' | 'take-first' | 'vaccinated' | 'take-second' | 'no-vaccine' | 'pay' | 'done'

/** Whose turn it is at each step, in the order of the story. */
export const TURNS: [Step, Role][] = [
  ['announce', 'center'],
  ['take-first', 'parent'],
  ['vaccinated', 'center'],
  ['take-second', 'parent'],
  ['no-vaccine', 'center'],
  ['pay', 'agent'],
  ['done', 'funder'],
]

/** What to do next in the demo story, read from what already happened. */
export function guideStep({ stock, trips }: { stock: Record<string, StockInfo>; trips: { state: CodeState }[] }): Step {
  const has = (state: CodeState) => trips.some((t) => t.state === state)
  if (has('Claimable')) return 'pay'
  if (has('Reserved')) return has('Vaccinated') ? 'no-vaccine' : 'vaccinated'
  if (has('Paid')) return 'done'
  if (!Object.values(stock).some((s) => s.state === 'Available')) return 'announce'
  return has('Vaccinated') ? 'take-second' : 'take-first'
}
