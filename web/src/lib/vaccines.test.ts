import { describe, expect, it } from 'vitest'
import { APPOINTMENTS, DEFAULT_OFFERED, planTrip, ROUTINE, vaccineId } from './vaccines'
import type { StockInfo } from './trip'

const stock = (over: Record<string, StockInfo['state']>) =>
  Object.fromEntries(Object.entries(over).map(([id, state]) => [id, { state, since: 0 }]))

it('follows the nine appointments of the national schedule', () => {
  expect(APPOINTMENTS.map((a) => a.id)).toEqual(['birth', 'w6', 'w10', 'w14', 'm6', 'm7', 'm8', 'm9', 'm15'])
  expect(APPOINTMENTS.find((a) => a.id === 'm9')?.vaccines).toEqual(['ipv', 'mr', 'yellow_fever'])
  expect(ROUTINE).toHaveLength(9)
})
it('leaves malaria for the clinic to add, since not every province has it', () => {
  expect(DEFAULT_OFFERED).not.toContain('malaria')
  expect(DEFAULT_OFFERED).toHaveLength(8)
})

describe('planTrip', () => {
  it('asks once for a vaccine two children need', () => {
    const plan = planTrip(['birth', 'w6'], stock({ bcg: 'Available', opv: 'Available', penta: 'Available', pneumo: 'Absent', rota: 'Unconfirmed' }))
    expect(plan).toEqual({ covered: ['bcg', 'opv', 'penta'], missing: ['pneumo'], unconfirmed: ['rota'], notOffered: [] })
  })
  it('says when a vaccine is not given in the area', () => {
    expect(planTrip(['m6'], {}).notOffered).toEqual(['malaria'])
  })
  it('accepts a campaign vaccine as the reason for the trip', () => {
    expect(planTrip(['cholera'], stock({ cholera: 'Available' })).covered).toEqual(['cholera'])
  })
})

describe('vaccineId', () => {
  it('turns a typed name into a name the contract accepts', () => {
    expect(vaccineId('  Fièvre typhoïde ')).toBe('fievre_typhoide')
    expect(vaccineId('Men-5 (CV)')).toBe('men_5_cv')
    expect(vaccineId('x'.repeat(50))).toHaveLength(32)
  })
  it('refuses an empty name', () => {
    expect(vaccineId(' !! ')).toBe('')
  })
})
