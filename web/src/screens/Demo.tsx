import { type ComponentType, useEffect, useRef, useState } from 'react'
import type { Role } from '../lib/accounts'
import type { ScreenProps } from '../lib/demo'
import { guideStep, type Step } from '../lib/guide'
import type { Demo as DemoState } from '../lib/useDemo'
import Proofs from '../ui/Proofs'
import Slip from '../ui/Slip'
import Agent from './Agent'
import Funder from './Funder'
import Health from './Health'
import Parent from './Parent'

const ROLES: [Role, string, ComponentType<ScreenProps>][] = [
  ['center', 'Clinic clerk', Health],
  ['parent', 'Caregiver', Parent],
  ['agent', 'Mobile money agent', Agent],
  ['funder', 'Donor', Funder],
]
const GUIDE: Record<Step, [role: Role, text: string]> = {
  announce: ['center', 'You are the clinic’s clerk on vaccination day. Announce that BCG is available.'],
  'take-first': ['parent', 'You are a caregiver. BCG is available: get a code before you pay for transport.'],
  vaccinated: ['center', 'Back at the clinic. Use the slip, then mark the child as vaccinated.'],
  'take-second': ['parent', 'The promise was kept, so nothing was paid. Now a second caregiver gets a BCG code.'],
  'no-vaccine': ['center', 'She arrives, but the last dose is gone. Use her slip and choose “No vaccine”.'],
  pay: ['agent', 'You are a mobile money agent near the clinic. Use her slip and pay her transport.'],
  done: ['funder', 'You are the donor. See what was paid and which vaccine is missing. Every step can be checked on Stellar.'],
}
const ORDER = Object.keys(GUIDE) as Step[]

export default function Demo({ demo }: { demo: DemoState }) {
  const { data, actions, busy, checking, error, proofs, restart } = demo
  const step = guideStep(data!)
  const [guideRole, text] = GUIDE[step]
  const [role, setRole] = useState<Role>(guideRole)
  const guide = useRef<HTMLDivElement>(null)
  const first = useRef(true)

  // The story moves to the next person when a step is done.
  useEffect(() => {
    setRole(guideRole)
    if (!first.current) guide.current?.scrollIntoView({ block: 'nearest' })
    first.current = false
  }, [step, guideRole])

  const Screen = ROLES.find(([id]) => id === role)![2]
  return (
    <main>
      <div ref={guide} className="bg-box text-white">
        <div className="mx-auto max-w-6xl px-5 py-6" aria-live="polite">
          <p>
            Step {ORDER.indexOf(step) + 1} of {ORDER.length}
          </p>
          <p className="mt-1 max-w-3xl text-2xl leading-snug font-bold text-balance">{text}</p>
        </div>
      </div>

      <nav aria-label="Who you are" className="bg-ice">
        <div className="mx-auto grid max-w-6xl grid-cols-2 sm:flex sm:px-5">
          {ROLES.map(([id, name]) => (
            <button
              key={id}
              type="button"
              aria-pressed={role === id}
              onClick={() => setRole(id)}
              className="min-h-12 border-b-4 border-transparent px-5 text-left font-bold text-slate hover:text-navy aria-pressed:border-box aria-pressed:bg-white aria-pressed:text-navy"
            >
              {name}
            </button>
          ))}
        </div>
      </nav>

      <div className="mx-auto grid max-w-6xl gap-12 px-5 py-8 lg:grid-cols-[1fr_22rem]">
        <div>
          <div role="status" className="empty:hidden">
            {busy && (
              <p className="mb-6 rounded-md bg-ice px-4 py-3 font-semibold">
                {checking ? 'Checking the last transaction. Please do not close this page.' : `Sending to Stellar, about 6 seconds. ${busy}.`}
              </p>
            )}
          </div>
          {error && (
            <p role="alert" className="mb-6 rounded-md border-2 border-gone px-4 py-3 font-semibold text-gone">
              {error}
            </p>
          )}
          <Screen data={data!} actions={actions} busy={Boolean(busy)} />
        </div>

        <aside className="space-y-10">
          {data!.slips.length > 0 && (
            <div>
              <h2 className="text-xl font-bold">Slips on paper</h2>
              <div className="mt-3 space-y-4">
                {data!.slips.toReversed().map((s) => (
                  <Slip key={s.code} slip={s} />
                ))}
              </div>
            </div>
          )}
          <div>
            <h2 className="text-xl font-bold">Recorded on Stellar</h2>
            <Proofs proofs={proofs} />
          </div>
          <button type="button" className="btn" disabled={Boolean(busy)} onClick={restart}>
            Start a new demo
          </button>
        </aside>
      </div>
    </main>
  )
}
