import { useId, useState } from 'react'
import { useTexts, vaccineName } from '../i18n'
import { newCode } from '../lib/code'
import { contractErrorCode } from '../lib/errors'
import type { Center, ProgramState } from '../lib/registry'
import { familyKey, useSlips } from '../lib/slips'
import { getCode, trip } from '../lib/trip'
import { useSending } from '../lib/useProgram'
import { APPOINTMENTS, MAX_CHILDREN, planTrip, ROUTINE, SCHEDULE_URL } from '../lib/vaccines'
import { CurrencyPicker, useMoney } from '../ui/Money'
import Slip from '../ui/Slip'
import Status from '../ui/Status'
import StockTag from '../ui/StockTag'

/** Choosing a clinic, then one trip. No account: a family has no role to protect. */
export default function Family({ state }: { state: ProgramState }) {
  const t = useTexts()
  const { slips, add, refresh } = useSlips(state.id)
  const [chosen, setChosen] = useState<number>()
  const clinics = state.centers.filter((c) => c.access === 'Active').toSorted((a, b) => a.name.localeCompare(b.name))
  const current = slips.filter((s) => s.trip.state === 'Reserved' || s.trip.state === 'Claimable')
  // One slip at a time on a phone: the next one waits until this trip is settled.
  const onTheWay = current.some((s) => s.trip.state === 'Reserved')
  const clinic = state.centers.find((c) => c.id === chosen)

  return (
    <div className="space-y-10">
      {current.length > 0 && (
        <section>
          <h2 className="text-2xl font-bold">{t.parent.current}</h2>
          {current.map(({ code, trip }) => (
            <div key={code} className="mt-4 max-w-sm">
              <Slip code={code} clinic={state.centers.find((c) => c.id === trip.center)?.name ?? ''} trip={trip} />
              <p className="mt-2 text-slate">{trip.state === 'Reserved' ? t.parent.currentNote : t.parent.refund}</p>
            </div>
          ))}
        </section>
      )}
      {!onTheWay && !clinic && (
        <section>
          <h2 className="text-2xl font-bold">{t.parent.pick}</h2>
          {!clinics.length && <p className="mt-2 text-slate">{t.parent.noClinic}</p>}
          <ul className="mt-4 grid max-w-xl gap-3">
            {clinics.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => setChosen(c.id)} className="w-full rounded-md border-2 border-box px-4 py-3 text-left hover:bg-ice">
                  <span className="block text-lg leading-tight font-bold">{c.name}</span>
                  <span className="block">{c.town}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {!onTheWay && clinic && (
        <div>
          <div className="mb-8 flex flex-wrap items-center justify-between gap-3 border-b border-ice pb-4">
            <p className="text-xl leading-tight">
              <b>{clinic.name}</b>
              <br />
              {clinic.town}
            </p>
            <button type="button" className="btn" onClick={() => setChosen(undefined)}>
              {t.parent.change}
            </button>
          </div>
          <Plan key={clinic.id} program={state.id} clinic={clinic} amount={state.amount} add={add} refresh={refresh} />
        </div>
      )}
    </div>
  )
}

interface PlanProps {
  program: number
  clinic: Center
  amount: number
  add(code: string): void
  refresh(): Promise<void>
}

function Plan({ program, clinic, amount, add, refresh }: PlanProps) {
  const t = useTexts()
  const money = useMoney()
  const id = useId()
  const [children, setChildren] = useState<string[]>(['birth'])
  const sending = useSending(refresh)
  const busy = Boolean(sending.busy)
  const open = clinic.access === 'Active'
  const campaigns = clinic.offered.filter((v) => !ROUTINE.includes(v))
  const plan = planTrip(children, clinic.stock)
  const all = [...plan.covered, ...plan.missing, ...plan.unconfirmed, ...plan.notOffered]

  const take = () => {
    const code = newCode()
    const run = async () => {
      const client = await trip(await familyKey())
      add(code)
      return client.takeCode(program, clinic.id, plan.covered, children.length, code)
    }
    const landed = () =>
      getCode(program, code).then(
        () => true,
        (e) => (contractErrorCode(e) === 1 ? false : Promise.reject(e)),
      )
    void sending.act(['taken', children.length, plan.covered], run, landed)
  }

  return (
    <section>
      <h2 className="text-2xl font-bold">{t.parent.title}</h2>
      {!open && <p className="mt-2 font-semibold text-gone">{t.parent.suspended}</p>}
      {!clinic.offered.length && <p className="mt-2 font-semibold">{t.parent.nothingOffered}</p>}
      <div className="mt-4 flex items-center gap-3">
        <span id={`${id}-n`} className="font-bold">
          {t.parent.children}
        </span>
        <span role="group" aria-labelledby={`${id}-n`} className="flex items-center">
          <button type="button" className="btn px-4" aria-label={t.parent.fewer} disabled={children.length === 1} onClick={() => setChildren(children.slice(0, -1))}>
            −
          </button>
          <output className="w-12 text-center text-2xl font-bold">{children.length}</output>
          <button type="button" className="btn px-4" aria-label={t.parent.more} disabled={children.length === MAX_CHILDREN} onClick={() => setChildren([...children, 'birth'])}>
            +
          </button>
        </span>
      </div>
      <p className="mt-4 max-w-prose text-slate">{t.parent.intro}</p>
      <div className="mt-3 grid max-w-xl gap-3 sm:grid-cols-2">
        {children.map((value, i) => (
          <label key={i} className="font-bold">
            {t.parent.child(i + 1)}
            <select
              value={value}
              onChange={(e) => setChildren(children.with(i, e.target.value))}
              className="mt-1 block h-13 w-full rounded-md border-2 border-slate bg-white px-2 font-normal"
            >
              {APPOINTMENTS.map((a) => (
                <option key={a.id} value={a.id}>
                  {t.appointments[a.id]}
                </option>
              ))}
              {campaigns.map((v) => (
                <option key={v} value={v}>
                  {t.parent.campaign(vaccineName(v, t))}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <p className="mt-3 max-w-prose text-slate">
        <a href={SCHEDULE_URL} target="_blank" rel="noreferrer" className="font-semibold text-box underline underline-offset-3">
          {t.parent.schedule}
          <span className="sr-only"> {t.newTab}</span>
        </a>
        . {t.parent.advice} {t.parent.private}
      </p>

      <h3 className="mt-8 text-xl font-bold">{t.parent.today}</h3>
      <ul className="mt-2 max-w-xl divide-y divide-ice border-y border-ice">
        {all.map((v) => (
          <li key={v} className="flex flex-wrap justify-between gap-x-4 py-2.5">
            <span className="font-bold">{vaccineName(v, t)}</span>
            <StockTag stock={clinic.stock[v] ?? { state: 'NotOffered', since: 0 }} />
          </li>
        ))}
      </ul>
      {open && !plan.covered.length && <p className="mt-3 max-w-prose font-semibold">{t.parent.nothing}</p>}
      {open && plan.covered.length > 0 && (
        <>
          {plan.covered.length < all.length && <p className="mt-3 max-w-prose font-semibold">{t.parent.partly}</p>}
          <p className="mt-4 text-lg font-bold">{t.parent.refundIs(money(amount))}</p>
          <CurrencyPicker />
          <button type="button" className="btn btn-main text-lg" disabled={busy} onClick={take}>
            {t.parent.take}
          </button>
          <p className="mt-3 max-w-prose text-slate">{t.parent.one}</p>
        </>
      )}
      <div className="mt-4 max-w-xl">
        <Status sending={sending} />
      </div>
      <p className="mt-6 max-w-prose text-slate">{t.parent.walk}</p>
    </section>
  )
}
