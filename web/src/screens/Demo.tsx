import { type ComponentType, useEffect, useRef, useState } from 'react'
import { say, useTexts } from '../i18n'
import type { Role } from '../lib/accounts'
import type { ScreenProps } from '../lib/demo'
import { errorMessage } from '../lib/errors'
import { guideStep, type Step } from '../lib/guide'
import type { Demo as DemoState } from '../lib/useDemo'
import Proofs from '../ui/Proofs'
import Slip from '../ui/Slip'
import Agent from './Agent'
import Funder from './Funder'
import Health from './Health'
import Parent from './Parent'

const SCREENS: [Role, ComponentType<ScreenProps>][] = [
  ['center', Health],
  ['parent', Parent],
  ['agent', Agent],
  ['funder', Funder],
]
/** Who acts at each step of the story, in order. */
const STEPS: [Step, Role][] = [
  ['announce', 'center'],
  ['take-first', 'parent'],
  ['vaccinated', 'center'],
  ['take-second', 'parent'],
  ['no-vaccine', 'center'],
  ['pay', 'agent'],
  ['done', 'funder'],
]

export default function Demo({ demo }: { demo: DemoState }) {
  const t = useTexts()
  const { data, actions, busy, checking, error, proofs, restart } = demo
  const step = guideStep(data!)
  const at = STEPS.findIndex(([id]) => id === step)
  const guideRole = STEPS[at][1]
  const [role, setRole] = useState<Role>(guideRole)
  const guide = useRef<HTMLDivElement>(null)
  const first = useRef(true)

  // The story moves to the next person when a step is done.
  useEffect(() => {
    setRole(guideRole)
    if (!first.current) guide.current?.scrollIntoView({ block: 'nearest' })
    first.current = false
  }, [step, guideRole])

  const Screen = SCREENS.find(([id]) => id === role)![1]
  return (
    <main>
      <div ref={guide} className="bg-box text-white">
        <div className="mx-auto max-w-6xl px-5 py-6" aria-live="polite">
          <p>{t.guide.step(at + 1, STEPS.length)}</p>
          <p className="mt-1 max-w-3xl text-2xl leading-snug font-bold text-balance">{t.guide[step]}</p>
        </div>
      </div>

      <nav aria-label={t.roles.label} className="bg-ice">
        <div className="mx-auto grid max-w-6xl grid-cols-2 sm:flex sm:px-5">
          {SCREENS.map(([id]) => (
            <button
              key={id}
              type="button"
              aria-pressed={role === id}
              onClick={() => setRole(id)}
              className="min-h-12 border-b-4 border-transparent px-5 text-left font-bold text-slate hover:text-navy aria-pressed:border-box aria-pressed:bg-white aria-pressed:text-navy"
            >
              {t.roles[id]}
            </button>
          ))}
        </div>
      </nav>

      <div className="mx-auto grid max-w-6xl gap-12 px-5 py-8 lg:grid-cols-[1fr_22rem]">
        <div>
          <div role="status" className="empty:hidden">
            {busy && (
              <p className="mb-6 rounded-md bg-ice px-4 py-3 font-semibold">
                {checking ? t.demo.checking : t.demo.sending(say(busy, t))}
              </p>
            )}
          </div>
          {Boolean(error) && (
            <p role="alert" className="mb-6 rounded-md border-2 border-gone px-4 py-3 font-semibold text-gone">
              {errorMessage(error, t)}
            </p>
          )}
          <Screen data={data!} actions={actions} busy={Boolean(busy)} />
        </div>

        <aside className="space-y-10">
          {data!.slips.length > 0 && (
            <div>
              <h2 className="text-xl font-bold">{t.demo.slips}</h2>
              <div className="mt-3 space-y-4">
                {data!.slips.toReversed().map((s) => (
                  <Slip key={s.code} slip={s} />
                ))}
              </div>
            </div>
          )}
          <div>
            <h2 className="text-xl font-bold">{t.demo.proofs}</h2>
            <Proofs proofs={proofs} />
          </div>
          <button type="button" className="btn" disabled={Boolean(busy)} onClick={restart}>
            {t.demo.restart}
          </button>
        </aside>
      </div>
    </main>
  )
}
