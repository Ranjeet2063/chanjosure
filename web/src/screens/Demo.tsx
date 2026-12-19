import { type ComponentType, useEffect, useRef } from 'react'
import { say, useTexts } from '../i18n'
import type { Role } from '../lib/accounts'
import type { ScreenProps } from '../lib/demo'
import { errorMessage } from '../lib/errors'
import { guideStep, TURNS } from '../lib/guide'
import type { Demo as DemoState } from '../lib/useDemo'
import Invite from '../ui/Invite'
import Proofs from '../ui/Proofs'
import Slip from '../ui/Slip'
import Agent from './Agent'
import Funder from './Funder'
import Health from './Health'
import Parent from './Parent'

const SCREENS: Record<Role, ComponentType<ScreenProps>> = { parent: Parent, center: Health, agent: Agent, funder: Funder }

export default function Demo({ demo }: { demo: DemoState }) {
  const t = useTexts()
  const { slips, actions, busy, checking, error, role, roles, play } = demo
  const data = demo.data!
  const step = guideStep(data)
  const at = TURNS.findIndex(([id]) => id === step)
  const turn = TURNS[at][1]
  const mine = turn === role
  const host = roles.length > 1
  const top = useRef<HTMLDivElement>(null)
  const first = useRef(true)

  // A finished step brings the next instruction back into view.
  useEffect(() => {
    if (!first.current) top.current?.scrollIntoView({ block: 'nearest' })
    first.current = false
  }, [step, role])

  const Screen = SCREENS[role]
  return (
    <main>
      <div ref={top} className="bg-box text-white">
        <div className="mx-auto max-w-6xl px-5 py-6" aria-live="polite">
          <p>{t.guide.step(at + 1, TURNS.length)}</p>
          {mine ? (
            <p className="mt-1 max-w-3xl text-2xl leading-snug font-bold text-balance">{t.guide[step]}</p>
          ) : (
            <>
              <p className="mt-1 text-2xl leading-snug font-bold">{t.demo.turn(t.roles[turn].name)}</p>
              <p className="mt-1 text-lg">{t.waiting[step]}</p>
              {roles.includes(turn) && (
                <button type="button" onClick={() => play(turn)} className="mt-4 min-h-12 rounded-md bg-card px-5 font-bold text-navy hover:bg-white">
                  {t.demo.play(t.roles[turn].name)}
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {host ? (
        <nav aria-label={t.roles.label} className="bg-ice">
          <div className="mx-auto grid max-w-6xl grid-cols-2 sm:flex sm:px-5">
            {roles.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={role === id}
                onClick={() => play(id)}
                className="min-h-12 border-b-4 border-transparent px-5 text-left font-bold text-slate hover:text-navy aria-pressed:border-box aria-pressed:bg-white aria-pressed:text-navy"
              >
                {t.roles[id].name}
              </button>
            ))}
          </div>
        </nav>
      ) : (
        <p className="bg-ice py-3">
          <span className="mx-auto block max-w-6xl px-5">
            <b>{t.roles[role].name}</b>. {t.demo.linked(demo.program!)}
          </span>
        </p>
      )}

      <div className="mx-auto grid max-w-6xl gap-12 px-5 py-8 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0">
          <div role="status" className="empty:hidden">
            {busy && (
              <p className="mb-6 rounded-md bg-ice px-4 py-3 font-semibold">{checking ? t.demo.checking : t.demo.sending(say(busy, t))}</p>
            )}
          </div>
          {Boolean(error) && (
            <p role="alert" className="mb-6 rounded-md border-2 border-gone px-4 py-3 font-semibold text-gone">
              {errorMessage(error, t)}
            </p>
          )}
          <Screen data={data} slips={slips} actions={actions} busy={Boolean(busy)} />
        </div>

        <aside className="min-w-0 space-y-10">
          {host && <Invite roles={roles.filter((r) => r !== role)} invite={demo.invite} />}
          {slips.length > 0 && role !== 'parent' && (
            <div>
              <h2 className="text-xl font-bold">{t.demo.slips}</h2>
              <div className="mt-3 space-y-4">
                {slips.toReversed().map((s) => (
                  <Slip key={s.code} slip={s} />
                ))}
              </div>
            </div>
          )}
          <div>
            <h2 className="text-xl font-bold">{t.demo.proofs}</h2>
            <Proofs proofs={data.proofs} />
          </div>
          <button type="button" className="btn" disabled={Boolean(busy)} onClick={demo.leave}>
            {host ? t.demo.restart : t.demo.leave}
          </button>
        </aside>
      </div>
    </main>
  )
}
