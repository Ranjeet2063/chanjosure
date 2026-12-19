import type { Label } from '../i18n'
import type { CodeState, StockInfo } from './trip'

const DAY = 86_400_000
const STROOPS = 10_000_000

/** One public event of the contract. */
export interface ChainEvent {
  name: string
  value: Record<string, unknown>
  /** Milliseconds since 1970. */
  at: number
  txHash: string
}
export interface Trip {
  /** SHA-256 of the code. The code itself is never published before the refund. */
  hash: string
  vaccines: string[]
  children: number
  state: CodeState
  missing: string[]
  at: number
  deadline: number
}
export interface Proof {
  label: Label
  txHash: string
  at: number
}
export interface DemoData {
  /** Refund for one wasted trip, in dollars (1 test XLM stands for 1 dollar). */
  amount: number
  dailyCap: number
  offered: string[]
  stock: Record<string, StockInfo>
  funds: { balance: number; reserved: number }
  record: { kept: number; broken: number }
  centerActive: boolean
  agentActive: boolean
  trips: Trip[]
  proofs: Proof[]
}

/**
 * Rebuilds a program from its public events, with the contract's own rules.
 * Every phone reads the same events, so every phone shows the same thing.
 */
export function replay(events: ChainEvent[], now: number): DemoData {
  const said = new Map<string, { available: boolean; at: number }>()
  const trips = new Map<string, Trip>()
  const d: DemoData = {
    amount: 0, dailyCap: 0, offered: [], stock: {}, funds: { balance: 0, reserved: 0 },
    record: { kept: 0, broken: 0 }, centerActive: false, agentActive: false, trips: [], proofs: [],
  }
  const xlm = (v: unknown) => Number(v) / STROOPS
  const settled = new Set<string>()

  for (const { name, value, at, txHash } of events) {
    const tell = (label: Label) => void d.proofs.push({ label, txHash, at })
    const trip = trips.get(String(value.code_hash))
    const close = (state: CodeState) => {
      if (!trip) return
      trip.state = state
      settled.add(trip.hash)
      d.funds.reserved -= d.amount
    }
    switch (name) {
      case 'opened':
        d.amount = xlm(value.amount)
        d.dailyCap = Number(value.daily_cap)
        tell(['program'])
        break
      case 'center':
        d.centerActive = Boolean(value.active)
        tell(['center', d.centerActive])
        break
      case 'agent':
        d.agentActive = Boolean(value.active)
        tell(['agent', d.agentActive])
        break
      case 'cap':
        d.dailyCap = Number(value.daily_cap)
        tell(['cap', d.dailyCap])
        break
      case 'funded':
        d.funds.balance += xlm(value.amount)
        tell(['filled', xlm(value.amount)])
        break
      case 'offered':
        d.offered = value.vaccines as string[]
        tell(['offered', d.offered.length])
        break
      case 'stock': {
        const vaccine = String(value.vaccine)
        const available = Boolean(value.available)
        const last = said.get(vaccine)
        said.set(vaccine, { available, at: last && !last.available && !available ? last.at : at })
        // One announcement can name many vaccines: it stays one line.
        const line = d.proofs.at(-1)
        if (line?.txHash !== txHash) tell(['announced', available ? [vaccine] : [], available ? [] : [vaccine]])
        else if (line.label[0] === 'announced') line.label[available ? 1 : 2].push(vaccine)
        break
      }
      case 'taken': {
        const hash = String(value.code_hash)
        const vaccines = value.vaccines as string[]
        const children = Number(value.children)
        trips.set(hash, { hash, vaccines, children, state: 'Reserved', missing: [], at, deadline: at + DAY })
        d.funds.reserved += d.amount
        tell(['taken', children, vaccines])
        break
      }
      case 'kept':
        close('Vaccinated')
        d.record.kept++
        tell(['vaccinated'])
        break
      case 'wasted':
        if (trip) Object.assign(trip, { state: 'Claimable', missing: value.missing, deadline: at + 7 * DAY })
        d.record.broken++
        tell(['noVaccine', value.missing as string[]])
        break
      case 'paid':
        close('Paid')
        d.funds.balance -= xlm(value.amount)
        tell(['paid', xlm(value.amount)])
        break
      case 'expired':
        close('Expired')
        tell(['expired'])
    }
  }

  for (const id of d.offered) {
    const last = said.get(id)
    const state = !last ? 'Unconfirmed' : !last.available ? 'Absent' : d.centerActive && now < last.at + DAY ? 'Available' : 'Unconfirmed'
    d.stock[id] = { state, since: last?.at ?? 0 }
  }
  d.trips = [...trips.values()].map((t) => (!settled.has(t.hash) && now >= t.deadline ? { ...t, state: 'Expired' } : t))
  return d
}
