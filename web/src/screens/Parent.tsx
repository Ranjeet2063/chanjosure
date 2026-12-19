import { useId, useState } from 'react'
import { useTexts, vaccineName } from '../i18n'
import type { ScreenProps } from '../lib/demo'
import { APPOINTMENTS, MAX_CHILDREN, planTrip, ROUTINE, SCHEDULE_URL } from '../lib/vaccines'
import { CurrencyPicker, useMoney } from '../ui/Money'
import Slip from '../ui/Slip'
import StockTag from '../ui/StockTag'

export default function Parent({ data, slips, actions, busy }: ScreenProps) {
  const t = useTexts()
  const money = useMoney()
  const id = useId()
  const [children, setChildren] = useState<string[]>(['birth'])
  const current = slips.filter((s) => s.trip.state === 'Reserved' || s.trip.state === 'Claimable')
  const waiting = current.some((s) => s.trip.state === 'Reserved')
  const campaigns = data.offered.filter((v) => !ROUTINE.includes(v))
  const plan = planTrip(children, data.stock)
  const all = [...plan.covered, ...plan.missing, ...plan.unconfirmed, ...plan.notOffered]

  return (
    <div className="space-y-10">
      {current.length > 0 && (
        <section>
          <h2 className="text-2xl font-bold">{t.parent.current}</h2>
          {current.map((s) => (
            <div key={s.code} className="mt-4 max-w-sm">
              <Slip slip={s} />
              <p className="mt-2 text-slate">{s.trip.state === 'Reserved' ? t.parent.currentNote : t.parent.refund}</p>
            </div>
          ))}
        </section>
      )}
      {/* One slip at a time on a phone: the next one waits until this trip is settled. */}
      {!waiting && (
        <section>
          <h2 className="text-2xl font-bold">{t.parent.title}</h2>
          {!data.centerActive && <p className="mt-2 font-semibold text-gone">{t.parent.suspended}</p>}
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
                <StockTag stock={data.stock[v] ?? { state: 'NotOffered', since: 0 }} />
              </li>
            ))}
          </ul>
          {plan.covered.length > 0 && data.centerActive ? (
            <>
              {plan.covered.length < all.length && <p className="mt-3 max-w-prose font-semibold">{t.parent.partly}</p>}
              <p className="mt-4 text-lg font-bold">{t.parent.refundIs(money(data.amount))}</p>
              <CurrencyPicker />
              <button type="button" className="btn btn-main text-lg" disabled={busy} onClick={() => actions.take(plan.covered, children.length)}>
                {t.parent.take}
              </button>
              <p className="mt-3 max-w-prose text-slate">{t.parent.one}</p>
            </>
          ) : (
            data.centerActive && <p className="mt-3 max-w-prose font-semibold">{t.parent.nothing}</p>
          )}
          <p className="mt-6 max-w-prose text-slate">{t.parent.walk}</p>
        </section>
      )}
    </div>
  )
}
