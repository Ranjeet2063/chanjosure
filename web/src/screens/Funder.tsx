import { useId, useState } from 'react'
import { useTexts, vaccineName } from '../i18n'
import type { ScreenProps } from '../lib/demo'
import { CurrencyPicker, useMoney } from '../ui/Money'
import StockTag from '../ui/StockTag'

export default function Funder({ data, actions, busy }: ScreenProps) {
  const { funds, record, stock, trips, offered } = data
  const t = useTexts()
  const money = useMoney()
  const id = useId()
  const [cap, setCap] = useState<string>()
  const absent = offered.filter((v) => stock[v]?.state === 'Absent')
  const total = record.kept + record.broken
  const limit = Number(cap ?? data.dailyCap)
  const rows: [string, string][] = [
    [t.funder.balance, money(funds.balance)],
    [t.funder.reserved, money(funds.reserved)],
    [t.funder.paid, String(trips.filter((trip) => trip.state === 'Paid').length)],
    [t.funder.kept, total ? t.funder.keptOf(record.kept, total) : t.funder.noTrip],
  ]
  const members = [
    { name: t.clinic, who: t.clinic, active: data.centerActive, set: actions.setCenterActive, alert: record.broken > 1 && record.broken > record.kept },
    { name: t.roles.agent.name, who: t.roles.agent.name, active: data.agentActive, set: actions.setAgentActive, alert: false },
  ]
  return (
    <div className="space-y-10">
      <section>
        <h2 className="text-2xl font-bold">{t.funder.title}</h2>
        <CurrencyPicker />
        <dl className="mt-4 divide-y divide-ice border-y border-ice">
          {rows.map(([name, value]) => (
            <div key={name} className="flex items-baseline justify-between gap-4 py-3">
              <dt>{name}</dt>
              <dd className="text-xl font-bold whitespace-nowrap">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-slate">{t.money.demo}</p>
      </section>

      <section>
        <h2 className="text-2xl font-bold">{t.funder.missing}</h2>
        {absent.length ? (
          <ul className="mt-3 space-y-2">
            {absent.map((v) => (
              <li key={v} className="border-l-8 border-gone bg-ice px-4 py-3">
                <span className="font-bold">{vaccineName(v, t)}</span> {t.funder.missingAt(t.clinic)}
                <br />
                <StockTag stock={stock[v]} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-slate">{t.funder.noneMissing}</p>
        )}
      </section>

      <section>
        <h2 className="text-2xl font-bold">{t.funder.control}</h2>
        <ul className="mt-3 divide-y divide-ice border-y border-ice">
          {members.map(({ name, who, active, set, alert }) => (
            <li key={name} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
              <span>
                <span className="block font-bold">{name}</span>
                <span className={`font-bold ${active ? 'text-there' : 'text-gone'}`}>{active ? t.funder.active : t.funder.inactive}</span>
              </span>
              <button type="button" className="btn" disabled={busy} onClick={() => set(!active)}>
                {active ? t.funder.suspend(who) : t.funder.restore(who)}
              </button>
              {alert && <p className="w-full max-w-prose font-semibold text-gone">{t.funder.alert}</p>}
            </li>
          ))}
        </ul>
        <form
          className="mt-4 flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            actions.setDailyCap(limit)
            setCap(undefined)
          }}
        >
          <label htmlFor={id} className="font-bold">
            {t.funder.cap}
            <input id={id} type="number" inputMode="numeric" min={1} max={500} required value={cap ?? data.dailyCap} onChange={(e) => setCap(e.target.value)} className="mt-1 block h-12 w-28 rounded-md border-2 border-slate px-3 text-xl" />
          </label>
          <button type="submit" className="btn min-h-12" disabled={busy || limit === data.dailyCap || !Number.isInteger(limit) || limit < 1}>
            {t.funder.saveCap}
          </button>
        </form>
      </section>

      <section>
        <h2 className="text-2xl font-bold">{t.funder.limits}</h2>
        <ul className="mt-3 max-w-prose list-disc space-y-2 pl-5 marker:text-box">
          {t.funder.limitsList.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>
    </div>
  )
}
