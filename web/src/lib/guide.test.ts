import { describe, expect, it } from 'vitest'
import { guideStep } from './guide'
import type { CodeState, Stock } from './trip'

const at = (stock: Stock, ...states: CodeState[]) =>
  guideStep({ stock: { bcg: { state: stock, since: 0 } }, trips: states.map((state) => ({ state })) })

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
  it('adapts when the first trip is already wasted', () => {
    expect(at('Absent', 'Claimable')).toBe('pay')
    expect(at('Absent', 'Paid')).toBe('done')
  })
  it('asks for a new announcement when nothing is there any more', () => {
    expect(at('Absent', 'Vaccinated')).toBe('announce')
  })
  it('still settles a family on the road after the vaccine runs out', () => {
    expect(at('Absent', 'Vaccinated', 'Reserved')).toBe('no-vaccine')
  })
})
