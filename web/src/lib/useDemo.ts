import { Keypair } from '@stellar/stellar-sdk'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Label } from '../i18n'
import { createDemoAccounts, createFunded, type Role } from './accounts'
import { attempt } from './attempt'
import { newCode } from './code'
import { type Actions, CLINIC_NAME, type DemoData, REFUND, ROLES, type Slip } from './demo'
import { type Invite, inviteLink, readInvite } from './invite'
import { type ChainEvent, replay } from './replay'
import { codeHash, type Done, eventReader, latestLedger, trip, type TripClient } from './trip'
import { DEFAULT_OFFERED } from './vaccines'

const DAILY_CAP = 20
const FUND = 500
const STORE = 'chanjosure-demo-4'
const POLL = 5000

interface Session extends Omit<Invite, 'key'> {
  /** Secrets of throwaway testnet accounts, kept in this tab only. */
  keys: Partial<Record<Role, string>>
  /** Codes taken on this phone, with their public name. */
  codes: { code: string; hash: string }[]
}

function load(): Session | undefined {
  try {
    return JSON.parse(sessionStorage.getItem(STORE) ?? 'null') ?? undefined
  } catch {
    return undefined
  }
}
function save(value: Session | undefined): void {
  try {
    if (value) sessionStorage.setItem(STORE, JSON.stringify(value))
    else sessionStorage.removeItem(STORE)
  } catch {
    // Private mode: the demo still works, it only forgets on refresh.
  }
}

export interface Demo {
  phase: 'home' | 'starting' | 'ready'
  /** What is being sent right now. */
  busy?: Label
  checking: boolean
  /** What went wrong, as thrown: the screen puts it into words. */
  error?: unknown
  program?: number
  role: Role
  /** Roles this phone can play. */
  roles: Role[]
  data?: DemoData
  slips: Slip[]
  actions: Actions
  start(role: Role): void
  play(role: Role): void
  invite(role: Role): string
  leave(): void
}

export function useDemo(): Demo {
  const [session, setSession] = useState<Session>()
  const [starting, setStarting] = useState(false)
  const [busy, setBusy] = useState<Label>()
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState<unknown>()
  const [data, setData] = useState<DemoData>()
  const sending = useRef(false)
  const clients = useRef<Partial<Record<Role, Promise<TripClient>>>>({})
  const reader = useRef<() => Promise<ChainEvent[]>>(undefined)

  const update = useCallback((next: Session | undefined) => {
    save(next)
    setSession(next)
  }, [])

  const refresh = useCallback(async (): Promise<DemoData> => {
    const read = reader.current!
    const next = replay(await read(), Date.now())
    // The demo may have changed while the network was answering.
    if (read === reader.current) setData(next)
    return next
  }, [])

  const open = useCallback(
    async (next: Session) => {
      clients.current = {}
      reader.current = eventReader(next.program, next.ledger)
      const { proofs } = await refresh()
      if (!proofs.length) {
        save(undefined)
        throw new Error('Demo gone')
      }
      update(next)
    },
    [refresh, update],
  )

  const begin = useCallback(async (run: () => Promise<void>) => {
    if (sending.current) return
    sending.current = true
    setError(undefined)
    setStarting(true)
    try {
      await run()
    } catch (e) {
      setError(e)
    } finally {
      setStarting(false)
      setBusy(undefined)
      sending.current = false
    }
  }, [])

  // An invitation opens its demo; a refresh brings the same demo back.
  useEffect(() => {
    const enter = () => {
      const invite = readInvite(location.hash)
      const saved = load()
      if (invite) {
        // The key leaves the address bar at once.
        history.replaceState(null, '', location.pathname + location.search)
        void begin(async () => {
          setBusy(['joining'])
          const { key, ...rest } = invite
          const secret = key ?? (await createFunded()).secret()
          await open({ ...rest, keys: { [rest.role]: secret }, codes: [] })
        })
      } else if (saved) {
        void begin(async () => {
          setBusy(['reopening'])
          await open(saved)
        })
      }
    }
    enter()
    const onHash = () => readInvite(location.hash) && enter()
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
  }, [begin, open])

  // What another phone does shows up here within seconds.
  const program = session?.program
  useEffect(() => {
    if (!program) return
    const timer = setInterval(() => {
      if (!document.hidden && !sending.current) refresh().catch(() => {})
    }, POLL)
    return () => clearInterval(timer)
  }, [program, refresh])

  const start = (role: Role) =>
    begin(async () => {
      setBusy(['accounts'])
      const [accounts, ledger] = await Promise.all([createDemoAccounts(), latestLedger()])
      const [center, agent] = [accounts.center.publicKey(), accounts.agent.publicKey()]
      const [funder, clerk] = await Promise.all([trip(accounts.funder), trip(accounts.center)])
      setBusy(['program'])
      const { value: id } = await funder.createProgram(REFUND, DAILY_CAP)
      setBusy(['center', true])
      await funder.addCenter(id, center, CLINIC_NAME)
      setBusy(['filled', FUND])
      const fund = async () => {
        await funder.addAgent(id, agent)
        await funder.fund(id, FUND)
      }
      await Promise.all([fund(), clerk.setOffered(id, DEFAULT_OFFERED)])
      const keys = Object.fromEntries(ROLES.map((r) => [r, accounts[r].secret()]))
      await open({ program: id, ledger, center, agent, role, keys, codes: [] })
    })

  const as = (role: Role): Promise<TripClient> => {
    const secret = session?.keys[role]
    if (!secret) throw new Error('Wrong phone')
    const client = (clients.current[role] ??= trip(Keypair.fromSecret(secret)))
    client.catch(() => delete clients.current[role])
    return client
  }

  const act = async (
    role: Role,
    label: Label,
    run: (client: TripClient, program: number) => Promise<Done<unknown>>,
    landed: (d: DemoData) => boolean,
    take?: { code: string; hash: string },
  ) => {
    // The ref, not the state, stops a fast double click.
    if (sending.current || !session) return
    sending.current = true
    setBusy(label)
    setError(undefined)
    // Kept before sending, so a lost connection never loses a code.
    if (take) update({ ...session, codes: [...session.codes, take] })
    try {
      await attempt(
        async () => run(await as(role), session.program),
        async () => landed(await refresh()),
        () => setChecking(true),
      )
      // The history can be a moment late behind the transaction.
      for (let i = 0; i < 10 && !landed(await refresh()); i++) await new Promise((done) => setTimeout(done, 1000))
    } catch (e) {
      setError(e)
    } finally {
      setBusy(undefined)
      setChecking(false)
      sending.current = false
    }
  }

  const same = (a: string[], b: string[]) => a.length === b.length && a.every((v) => b.includes(v))
  const settle = async (role: Role, label: Label, code: string, states: string[], run: (c: TripClient, p: number) => Promise<Done<unknown>>) => {
    const hash = await codeHash(code)
    return act(role, label, run, (d) => d.trips.some((t) => t.hash === hash && states.includes(t.state)))
  }
  const count = data?.proofs.length ?? 0

  const actions: Actions = {
    setOffered: (vaccines) =>
      act('center', ['offered', vaccines.length], (c, p) => c.setOffered(p, vaccines), (d) => same(d.offered, vaccines) && d.proofs.length > count),
    announce: (available, absent) =>
      act('center', ['announced', available, absent], (c, p) => c.announce(p, available, absent), (d) => d.proofs.length > count &&
        available.every((v) => d.stock[v]?.state === 'Available') && absent.every((v) => d.stock[v]?.state === 'Absent')),
    take: async (vaccines, children) => {
      const code = newCode()
      const hash = await codeHash(code)
      return act('parent', ['taken', children, vaccines], (c, p) => c.takeCode(p, session!.center, vaccines, children, code),
        (d) => d.trips.some((t) => t.hash === hash), { code, hash })
    },
    markVaccinated: (code) => settle('center', ['vaccinated'], code, ['Vaccinated'], (c, p) => c.markVaccinated(p, code)),
    markMissing: (code, missing) =>
      settle('center', ['noVaccine', missing], code, ['Claimable', 'Paid'], (c, p) => c.markWastedTrip(p, code, missing)),
    pay: (code) => settle('agent', ['paid', data?.amount ?? REFUND], code, ['Paid'], (c, p) => c.redeem(p, code)),
    setCenterActive: (active) =>
      act('funder', ['center', active], (c, p) => c.setCenterActive(p, session!.center, active), (d) => d.centerActive === active),
    setAgentActive: (active) =>
      act('funder', ['agent', active], (c, p) => c.setAgentActive(p, session!.agent, active), (d) => d.agentActive === active),
    setDailyCap: (cap) => act('funder', ['cap', cap], (c, p) => c.setDailyCap(p, cap), (d) => d.dailyCap === cap),
  }

  const slips = useMemo(
    () => (session?.codes ?? []).flatMap(({ code, hash }) => {
      const found = data?.trips.find((t) => t.hash === hash)
      return found ? [{ code, trip: found }] : []
    }),
    [session, data],
  )

  return {
    phase: starting ? 'starting' : session && data ? 'ready' : 'home',
    busy, checking, error, data, slips, actions, start,
    program: session?.program,
    role: session?.role ?? 'parent',
    roles: session ? ROLES.filter((r) => session.keys[r]) : [],
    play: (role) => session?.keys[role] && update({ ...session, role }),
    invite: (role) => inviteLink(location.href, { ...session!, role, key: session!.keys[role] }),
    leave: () => {
      reader.current = undefined
      update(undefined)
      setData(undefined)
      setError(undefined)
    },
  }
}
