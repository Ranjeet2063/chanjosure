import { describe, expect, it } from 'vitest'
import { type ChainEvent, replay } from './replay'

const HOUR = 3_600_000
const T0 = Date.UTC(2026, 11, 20, 8)
let tx = 0
const ev = (name: string, value: Record<string, unknown>, at = T0, txHash = `tx${++tx}`): ChainEvent => ({ name, value, at, txHash })
const opened = () => [
  ev('opened', { amount: 100_000_000n, daily_cap: 20 }),
  ev('center', { name: 'Demo health centre', active: true }),
  ev('agent', { active: true }),
  ev('funded', { amount: 5_000_000_000n }),
  ev('offered', { vaccines: ['bcg', 'mr'] }),
]
const day = (at = T0) => [ev('stock', { vaccine: 'bcg', available: true }, at, `day${at}`), ev('stock', { vaccine: 'mr', available: false }, at, `day${at}`)]
const taken = (hash = 'aa', at = T0) => ev('taken', { code_hash: hash, vaccines: ['bcg'], children: 3 }, at)

describe('replay', () => {
  it('reads the program as it was opened', () => {
    const d = replay(opened(), T0)
    expect(d).toMatchObject({
      amount: 10, dailyCap: 20, offered: ['bcg', 'mr'], funds: { balance: 500, reserved: 0 },
      centerActive: true, agentActive: true, trips: [], record: { kept: 0, broken: 0 },
    })
    expect(d.stock).toEqual({ bcg: { state: 'Unconfirmed', since: 0 }, mr: { state: 'Unconfirmed', since: 0 } })
  })
  it('keeps "available" for 24 hours and "absent" from its first day', () => {
    const events = [...opened(), ...day(), ...day(T0 + 23 * HOUR)]
    expect(replay(events, T0 + 24 * HOUR).stock).toEqual({
      bcg: { state: 'Available', since: T0 + 23 * HOUR },
      mr: { state: 'Absent', since: T0 },
    })
    expect(replay(events, T0 + 47 * HOUR).stock.bcg.state).toBe('Unconfirmed')
  })
  it('holds one refund for a family of three', () => {
    const d = replay([...opened(), ...day(), taken()], T0)
    expect(d.funds).toEqual({ balance: 500, reserved: 10 })
    expect(d.trips).toEqual([{ hash: 'aa', vaccines: ['bcg'], children: 3, state: 'Reserved', missing: [], at: T0, deadline: T0 + 24 * HOUR }])
  })
  it('follows a wasted trip to its refund', () => {
    const wasted = [...opened(), ...day(), taken(), ev('wasted', { code_hash: 'aa', missing: ['bcg'] }, T0 + HOUR, 'w'), ev('stock', { vaccine: 'bcg', available: false }, T0 + HOUR, 'w')]
    const open = replay(wasted, T0 + HOUR)
    expect(open.trips[0]).toMatchObject({ state: 'Claimable', missing: ['bcg'], deadline: T0 + 169 * HOUR })
    expect(open.record).toEqual({ kept: 0, broken: 1 })
    const paid = replay([...wasted, ev('paid', { code_hash: 'aa', amount: 100_000_000n }, T0 + 2 * HOUR)], T0 + 2 * HOUR)
    expect(paid.trips[0].state).toBe('Paid')
    expect(paid.funds).toEqual({ balance: 490, reserved: 0 })
  })
  it('frees the money of a kept promise', () => {
    const d = replay([...opened(), ...day(), taken(), ev('kept', { code_hash: 'aa' })], T0)
    expect(d.trips[0].state).toBe('Vaccinated')
    expect(d.funds).toEqual({ balance: 500, reserved: 0 })
    expect(d.record).toEqual({ kept: 1, broken: 0 })
  })
  it('shows a late code as expired while its money is still held', () => {
    const d = replay([...opened(), ...day(), taken()], T0 + 24 * HOUR)
    expect(d.trips[0].state).toBe('Expired')
    expect(d.funds.reserved).toBe(10)
    expect(replay([...opened(), ...day(), taken(), ev('expired', { code_hash: 'aa' })], T0 + 25 * HOUR).funds.reserved).toBe(0)
  })
  it('shows what the donor changed', () => {
    const d = replay([...opened(), ...day(), ev('center', { active: false }), ev('agent', { active: false }), ev('cap', { daily_cap: 5 })], T0)
    expect(d).toMatchObject({ centerActive: false, agentActive: false, dailyCap: 5 })
    expect(d.stock.bcg.state).toBe('Unconfirmed')
  })
  it('tells one line per transaction', () => {
    const events = [...opened(), ...day(), taken(), ev('wasted', { code_hash: 'aa', missing: ['bcg'] }, T0, 'w'), ev('stock', { vaccine: 'bcg', available: false }, T0, 'w')]
    expect(replay(events, T0).proofs.map((p) => p.label)).toEqual([
      ['program'], ['center', true], ['agent', true], ['filled', 500], ['offered', 2],
      ['announced', ['bcg'], ['mr']], ['taken', 3, ['bcg']], ['noVaccine', ['bcg']],
    ])
  })
})
