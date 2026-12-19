import type { Keypair } from '@stellar/stellar-sdk'
import { useMemo, useRef } from 'react'
import { useTexts } from '../i18n'
import { type ChainEvent, history } from '../lib/history'
import { checkCode, place, type ProgramState } from '../lib/registry'
import { trip, type TripClient } from '../lib/trip'
import { type Sending, useSending } from '../lib/useProgram'
import Page, { onBlue } from '../ui/Page'
import Proofs from '../ui/Proofs'
import Status from '../ui/Status'
import Agent from './Agent'
import Clinic from './Clinic'
import Donor from './Donor'

export interface SpaceProps {
  state: ProgramState
  events: ChainEvent[]
  client(): Promise<TripClient>
  sending: Sending
}
interface Props {
  state: ProgramState
  events: ChainEvent[]
  me: Keypair
  /** A member created to try the program, opened by a link. */
  trial: boolean
  refresh(): Promise<void>
  onOut(): void
  onForget(): void
}

/** The only space this key opens. There is no way from one role to another. */
export default function Space({ state, events, me, trial, refresh, onOut, onForget }: Props) {
  const t = useTexts()
  const sending = useSending(refresh)
  const address = me.publicKey()
  const { role, status, center } = place(state, address)
  const loading = useRef<Promise<TripClient>>(undefined)
  const client = () => {
    loading.current ??= trip(me)
    loading.current.catch(() => (loading.current = undefined))
    return loading.current
  }
  const centerId = center?.id
  const lines = useMemo(() => {
    const all = history(events)
    if (role === 'Funder') return all
    return all.filter((l) => (role === 'Agent' ? l.by === address : l.center === centerId))
  }, [events, role, address, centerId])

  const where = [center?.name, t.program.named(state.name, state.id)].filter(Boolean).join(', ')
  const out = !trial && (
    <button type="button" className={onBlue} onClick={onOut}>
      {t.login.out}
    </button>
  )

  if (status === 'waiting') {
    return (
      <Page title={t.waiting.title} note={where} aside={out}>
        <p className="max-w-prose text-lg">{role === 'Clerk' ? t.waiting.manager : t.waiting.donor}</p>
        <p className="my-5 inline-block bg-card px-4 py-2 font-code text-4xl font-bold whitespace-nowrap">{checkCode(address)}</p>
        <p role="status" className="text-slate">
          {t.waiting.auto}
        </p>
      </Page>
    )
  }
  if (status !== 'active' || !role) {
    const unknown = status === 'unknown'
    return (
      <Page title={unknown ? t.denied.unknown : t.denied.suspended} note={where} aside={out}>
        <p className="max-w-prose text-lg">{unknown ? t.denied.unknownNote : t.denied.suspendedNote}</p>
        {unknown && !trial && (
          <button type="button" className="btn mt-5" onClick={onForget}>
            {t.denied.forget}
          </button>
        )}
      </Page>
    )
  }

  const props: SpaceProps = { state, events, client, sending }
  const name = state.members.find((m) => m.address === address)?.name
  return (
    <Page title={t.roles[role].name} note={[trial && t.space.trial, name, where].filter(Boolean).join(', ')} aside={out}>
      <div className="grid gap-12 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0">
          {/* Stays in sight: the button pressed can be far down the page. */}
          {Boolean(sending.busy || sending.error) && (
            <div className="sticky top-3 z-10 mb-6">
              <Status sending={sending} />
            </div>
          )}
          {role === 'Funder' && <Donor {...props} />}
          {(role === 'Manager' || role === 'Clerk') && center && <Clinic {...props} clinic={center} manages={role === 'Manager'} />}
          {role === 'Agent' && <Agent {...props} />}
        </div>
        <aside className="min-w-0">
          <Proofs lines={lines} centers={role === 'Funder' ? state.centers : []} />
        </aside>
      </div>
    </Page>
  )
}
