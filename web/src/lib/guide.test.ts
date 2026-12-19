import { describe, expect, it } from 'vitest'
import { guideStep } from './guide'
import type { Slip } from './demo'

const slip = (state: Slip['state']): Slip => ({ code: 'A', vaccine: 'bcg', state, deadline: 0 })
const at = (stock: 'Available' | 'Absent' | 'Unconfirmed', ...states: Slip['state'][]) =>
  guideStep({ stock: { bcg: { state: stock, since: 0 } }, slips: states.map(slip) })

describe('guideStep', () => {
  it('follows the story in order', () => {
    expect(at('Unconfirmed')).toBe('announce')
    expect(at('Available')).toBe('take-first')
    expect(at('Available', 'Reserved')).toBe('vaccinated')
    expect(at('Available', 'Vaccinated')).toBe('take-second')
    expect(at('Available', 'Vaccinated', 'Reserved')).toBe('no-vaccine')
    expect(at('Absent', 'Vaccinated', 'Claimable')).toBe('pay')
    expect(at('Absent', 'Vaccinated', 'Paid')).toBe('done')
  })
  it('adapts when the judge marks the first trip as wasted', () => {
    expect(at('Absent', 'Claimable')).toBe('pay')
    expect(at('Absent', 'Paid')).toBe('done')
  })
  it('asks for a new announcement if the vaccine was set absent too early', () => {
    expect(at('Absent', 'Vaccinated')).toBe('announce')
  })
  it('still lets a caregiver on the road be settled after the vaccine runs out', () => {
    expect(at('Absent', 'Vaccinated', 'Reserved')).toBe('no-vaccine')
  })
})
