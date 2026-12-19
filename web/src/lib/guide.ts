import type { DemoData } from './demo'

export type Step = 'announce' | 'take-first' | 'vaccinated' | 'take-second' | 'no-vaccine' | 'pay' | 'done'

/** What to do next in the demo story, read from what already happened. */
export function guideStep({ stock, slips }: Pick<DemoData, 'stock' | 'slips'>): Step {
  const has = (state: string) => slips.some((s) => s.state === state)
  if (has('Claimable')) return 'pay'
  if (has('Paid')) return 'done'
  if (has('Reserved')) return has('Vaccinated') ? 'no-vaccine' : 'vaccinated'
  if (stock.bcg?.state !== 'Available') return 'announce'
  return has('Vaccinated') ? 'take-second' : 'take-first'
}
