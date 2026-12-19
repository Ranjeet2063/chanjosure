import { useId, useState } from 'react'
import { useTexts, vaccineName } from '../i18n'
import type { ScreenProps, Trip } from '../lib/demo'
import { CAMPAIGNS, ROUTINE, vaccineId } from '../lib/vaccines'
import Check from '../ui/Check'
import OpenSlip from '../ui/OpenSlip'
import StockTag from '../ui/StockTag'

const toggle = (list: string[], id: string, on: boolean) => (on ? [...list, id] : list.filter((v) => v !== id))

/** The day's list: one tick per vaccine, one announcement for all. */
function Today({ data, actions, busy }: ScreenProps) {
  const t = useTexts()
  // Only what the clerk changed; the rest follows the last announcement.
  const [changed, setChanged] = useState<Record<string, boolean>>({})
  const there = (v: string) => changed[v] ?? data.stock[v]?.state !== 'Absent'
  return (
    <section>
      <h2 className="text-2xl font-bold">{t.health.title}</h2>
      <p className="mt-1 max-w-prose text-slate">{t.health.intro}</p>
      <ul className="mt-4 grid max-w-2xl border-t border-ice sm:grid-cols-2 sm:gap-x-8">
        {data.offered.map((v) => (
          <li key={v} className="border-b border-ice">
            <Check
              name={vaccineName(v, t)}
              label={t.health.isThere(vaccineName(v, t))}
              checked={there(v)}
              disabled={busy || !data.centerActive}
              onChange={(on) => setChanged({ ...changed, [v]: on })}
            >
              <StockTag stock={data.stock[v]} />
            </Check>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="btn btn-main mt-4"
        disabled={busy || !data.centerActive || !data.offered.length}
        onClick={() => {
          actions.announce(data.offered.filter(there), data.offered.filter((v) => !there(v)))
          setChanged({})
        }}
      >
        {t.health.announce}
      </button>
    </section>
  )
}

function Settle({ code, trip, actions, busy }: Pick<ScreenProps, 'actions' | 'busy'> & { code: string; trip: Trip }) {
  const t = useTexts()
  const [missing, setMissing] = useState<string[]>([])
  return (
    <>
      <button type="button" className="btn btn-main" disabled={busy || missing.length > 0} onClick={() => actions.markVaccinated(code)}>
        {t.health.vaccinated}
      </button>
      <fieldset className="mt-5">
        <legend className="font-bold">{t.health.missingTitle}</legend>
        {trip.vaccines.map((v) => (
          <Check
            key={v}
            name={vaccineName(v, t)}
            label={t.health.isMissing(vaccineName(v, t))}
            checked={missing.includes(v)}
            disabled={busy}
            onChange={(on) => setMissing(toggle(missing, v, on))}
          />
        ))}
      </fieldset>
      <button type="button" className="btn mt-2" disabled={busy || !missing.length} onClick={() => actions.markMissing(code, missing)}>
        {t.health.openRefund}
      </button>
      <p className="mt-3 text-slate">{t.health.note}</p>
    </>
  )
}

/** Which vaccines this clinic gives. Provinces do not all have the same ones. */
function Area({ data, actions, busy }: ScreenProps) {
  const t = useTexts()
  const id = useId()
  const [draft, setDraft] = useState<string[]>()
  const [other, setOther] = useState('')
  const list = draft ?? data.offered
  const extra = [...new Set([...CAMPAIGNS, ...data.offered, ...list])].filter((v) => !ROUTINE.includes(v))
  const off = busy || !data.centerActive
  const group = (title: string, ids: string[]) => (
    <fieldset className="mt-5">
      <legend className="text-lg font-bold">{title}</legend>
      <div className="grid max-w-2xl sm:grid-cols-2 sm:gap-x-8">
        {ids.map((v) => (
          <Check key={v} name={vaccineName(v, t)} checked={list.includes(v)} disabled={off} onChange={(on) => setDraft(toggle(list, v, on))} />
        ))}
      </div>
    </fieldset>
  )
  return (
    <section>
      <h2 className="text-2xl font-bold">{t.health.areaTitle}</h2>
      <p className="mt-1 max-w-prose text-slate">{t.health.areaIntro}</p>
      {group(t.health.routine, ROUTINE)}
      {group(t.health.campaigns, extra)}
      <form
        className="mt-3 flex max-w-md flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          const added = vaccineId(other)
          if (added) setDraft([...new Set([...list, added])])
          setOther('')
        }}
      >
        <label htmlFor={id} className="flex-[1_1_13rem] font-bold">
          {t.health.other}
          <input id={id} value={other} maxLength={40} disabled={off} onChange={(e) => setOther(e.target.value)} className="mt-1 block h-12 w-full rounded-md border-2 border-slate px-3 font-normal" />
        </label>
        <button type="submit" className="btn min-h-12" disabled={off || !vaccineId(other)}>
          {t.health.add}
        </button>
      </form>
      <button
        type="button"
        className="btn btn-main mt-5"
        disabled={off || !draft || !list.length}
        onClick={() => {
          actions.setOffered(list)
          setDraft(undefined)
        }}
      >
        {t.health.save}
      </button>
    </section>
  )
}

export default function Health(props: ScreenProps) {
  const { data, slips, actions, busy } = props
  const t = useTexts()
  const expected = data.trips.filter((trip) => trip.state === 'Reserved')
  const arrival = (
    <section key="arrival">
      <h2 className="text-2xl font-bold">{t.health.arrival}</h2>
      <p className="mt-1 mb-4 font-semibold">
        {expected.length ? t.health.expected(expected.length, expected.reduce((n, trip) => n + trip.children, 0)) : t.health.nobody}
      </p>
      <OpenSlip data={data} slips={slips} ready="Reserved">
        {(code, trip) => <Settle key={code} code={code} trip={trip} actions={actions} busy={busy} />}
      </OpenSlip>
    </section>
  )
  const today = <Today key="today" {...props} />
  // A person at the desk comes before the daily list.
  return (
    <div className="space-y-12">
      {!data.centerActive && <p className="max-w-prose font-semibold text-gone">{t.health.suspended}</p>}
      {expected.length ? [arrival, today] : [today, arrival]}
      <Area {...props} />
    </div>
  )
}
