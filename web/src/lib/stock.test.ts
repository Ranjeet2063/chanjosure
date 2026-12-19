import { expect, it } from 'vitest'
import { stockText } from './stock'

const NOW = Date.UTC(2026, 11, 19, 12)
const DAY = 86_400_000

it('says what a caregiver needs to know', () => {
  expect(stockText({ state: 'Available', since: NOW }, NOW)).toBe('Available today')
  expect(stockText({ state: 'Unconfirmed', since: 0 }, NOW)).toBe('Not confirmed today')
  expect(stockText(undefined, NOW)).toBe('Not confirmed today')
})
it('counts the days of a stockout', () => {
  expect(stockText({ state: 'Absent', since: NOW - 3_600_000 }, NOW)).toBe('Missing since today')
  expect(stockText({ state: 'Absent', since: NOW - DAY }, NOW)).toBe('Missing for 1 day')
  expect(stockText({ state: 'Absent', since: NOW - 21 * DAY }, NOW)).toBe('Missing for 21 days')
})
