import { Keypair } from '@stellar/stellar-sdk'
import { useCallback, useEffect, useRef, useState } from 'react'
import { type Accounts, createDemoAccounts, type Role } from './accounts'
import { attempt } from './attempt'
import { newCode } from './code'
import { type Actions, CLINIC_NAME, type DemoData, type Proof, REFUND, type Slip, VACCINES, vaccineName } from './demo'
import { contractErrorCode, errorMessage } from './errors'
import { type CodeInfo, type Done, getCode, getFunds, getRecord, getStock, trip, type TripClient } from './trip'

const DAILY_CAP = 20
const FUND = 500
const STORE = 'chanjosure-demo-2'

interface Session {
  program: number
  accounts: Accounts
}
interface Saved {
  program: number
  /** Secrets of throwaway testnet accounts, kept in this tab only. */
  keys: Record<Role, string>
  slips: Slip[]
  proofs: Proof[]
}

function load(): Saved | undefined {
  try {
    return JSON.parse(sessionStorage.getItem(STORE) ?? 'null') ?? undefined
  } catch {
    return undefined
  }
}
function save(value: Saved | null): void {
  try {
    if (value) sessionStorage.setItem(STORE, JSON.stringify(value))
    else sessionStorage.removeItem(STORE)
  } catch {
    // Private mode: the demo still works, it only forgets on refresh.
  }
}

const mapRoles = <A, B>(from: Record<Role, A>, f: (a: A) => B): Record<Role, B> => ({
  funder: f(from.funder), center: f(from.center), agent: f(from.agent), parent: f(from.parent),
})

async function findCode(program: number, code: string): Promise<CodeInfo | undefined> {
  try {
    return await getCode(program, code)
  } catch (e) {
    if (contractErrorCode(e) === 1) return undefined
    throw e
  }
}

async function readChain(program: number, center: string, slips: Slip[]): Promise<DemoData> {
  const [stocks, funds, record, infos] = await Promise.all([
    Promise.all(VACCINES.map((v) => getStock(program, center, v.id))),
    getFunds(program),
    getRecord(program, center),
    Promise.all(slips.map((s) => getCode(program, s.code))),
  ])
  return {
    stock: Object.fromEntries(VACCINES.map((v, i) => [v.id, stocks[i]])),
    funds,
    record,
    slips: slips.map((s, i) => ({ ...s, state: infos[i].state, deadline: infos[i].deadline.getTime() })),
  }
}

export interface Demo {
  phase: 'home' | 'starting' | 'ready'
  /** What is being sent right now, in plain words. */
  busy?: string
  checking: boolean
  error?: string
  data?: DemoData
  proofs: Proof[]
  actions: Actions
  start(): void
  restart(): void
}

export function useDemo(): Demo {
  const [phase, setPhase] = useState<Demo['phase']>('home')
  const [busy, setBusy] = useState<string>()
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState<string>()
  const [data, setData] = useState<DemoData>()
  const [proofs, setProofs] = useState<Proof[]>([])
  const session = useRef<Session>(undefined)
  const clients = useRef<Partial<Record<Role, Promise<TripClient>>>>({})
  const sending = useRef(false)

  const as = (role: Role): Promise<TripClient> => {
    const client = (clients.current[role] ??= trip(session.current!.accounts[role]))
    client.catch(() => delete clients.current[role])
    return client
  }

  const open = useCallback(async (next: Session, slips: Slip[]) => {
    session.current = next
    clients.current = {}
    setData(await readChain(next.program, next.accounts.center.publicKey(), slips))
    setPhase('ready')
  }, [])

  // A refresh brings the same demo back.
  useEffect(() => {
    const saved = load()
    if (!saved) return
    setPhase('starting')
    setBusy('Opening your demo again')
    setProofs(saved.proofs)
    const accounts = mapRoles(saved.keys, (key) => Keypair.fromSecret(key))
    open({ program: saved.program, accounts }, saved.slips)
      .catch((e) => {
        // The program is gone after a testnet reset: start over.
        if (contractErrorCode(e) !== undefined) save(null)
        setProofs([])
        setPhase('home')
        setError(errorMessage(e))
      })
      .finally(() => setBusy(undefined))
  }, [open])

  useEffect(() => {
    if (phase !== 'ready' || !session.current || !data) return
    const { program, accounts } = session.current
    save({ program, keys: mapRoles(accounts, (k) => k.secret()), slips: data.slips, proofs })
  }, [phase, data, proofs])

  const start = async () => {
    if (sending.current) return
    sending.current = true
    setError(undefined)
    setProofs([])
    setPhase('starting')
    const step = async <T,>(label: string, run: () => Promise<Done<T>>): Promise<T> => {
      setBusy(label)
      const { value, txHash } = await run()
      setProofs((p) => [...p, { label, txHash }])
      return value
    }
    try {
      setBusy('Creating four test accounts')
      const accounts = await createDemoAccounts()
      const funder = await trip(accounts.funder)
      const program = await step('Refund program opened', () => funder.createProgram(REFUND, DAILY_CAP))
      const center = accounts.center.publicKey()
      await step('Health centre approved', () => funder.addCenter(program, center, CLINIC_NAME))
      await step('Mobile money agent approved', () => funder.addAgent(program, accounts.agent.publicKey()))
      await step(`Fund filled with ${FUND} XLM`, () => funder.fund(program, FUND))
      await open({ program, accounts }, [])
    } catch (e) {
      setPhase('home')
      setError(errorMessage(e))
    } finally {
      setBusy(undefined)
      sending.current = false
    }
  }

  const act = async (
    role: Role,
    label: string,
    run: (client: TripClient, program: number) => Promise<Done<unknown>>,
    landed: (program: number) => Promise<boolean>,
    slip?: { code: string },
  ) => {
    // The ref, not the state, stops a fast double click.
    if (sending.current || !session.current || !data) return
    sending.current = true
    const { program, accounts } = session.current
    setBusy(label)
    setError(undefined)
    try {
      const { txHash } = await attempt(
        async () => run(await as(role), program),
        () => landed(program),
        () => setChecking(true),
      )
      setProofs((p) => [...p, { label, txHash }])
      let slips = data.slips
      if (slip && !slips.some((s) => s.code === slip.code)) {
        const info = await getCode(program, slip.code)
        slips = [...slips, { code: slip.code, vaccine: info.vaccine, state: info.state, deadline: info.deadline.getTime() }]
      }
      setData(await readChain(program, accounts.center.publicKey(), slips))
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(undefined)
      setChecking(false)
      sending.current = false
    }
  }

  const stateIs = (code: string, ...states: string[]) => async (program: number) => {
    const info = await findCode(program, code)
    return info !== undefined && states.includes(info.state)
  }

  const actions: Actions = {
    announce: (vaccine, available) =>
      act(
        'center',
        `${vaccineName(vaccine)} announced as ${available ? 'available' : 'absent'}`,
        (c, p) => c.confirm(p, vaccine, available),
        async (p) =>
          (await getStock(p, session.current!.accounts.center.publicKey(), vaccine)).state === (available ? 'Available' : 'Absent'),
      ),
    take: (vaccine) => {
      const code = newCode()
      const center = session.current!.accounts.center.publicKey()
      return act(
        'parent',
        `Code taken for ${vaccineName(vaccine)}`,
        (c, p) => c.takeCode(p, center, vaccine, code),
        async (p) => (await findCode(p, code)) !== undefined,
        { code },
      )
    },
    markVaccinated: (code) =>
      act('center', `${code}: child vaccinated`, (c, p) => c.markVaccinated(p, code), stateIs(code, 'Vaccinated'), { code }),
    markNoVaccine: (code) =>
      act('center', `${code}: no vaccine, refund open`, (c, p) => c.markWastedTrip(p, code), stateIs(code, 'Claimable', 'Paid'), { code }),
    pay: (code) =>
      act('agent', `${code}: transport paid back`, (c, p) => c.redeem(p, code), stateIs(code, 'Paid'), { code }),
  }

  const restart = () => {
    save(null)
    session.current = undefined
    setData(undefined)
    setProofs([])
    setError(undefined)
    setPhase('home')
  }

  return { phase, busy, checking, error, data, proofs, actions, start, restart }
}
