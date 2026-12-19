import { useTexts } from '../i18n'
import { type ScreenProps, VACCINES } from '../lib/demo'
import StockTag from '../ui/StockTag'

export default function Funder({ data: { funds, record, stock, slips } }: ScreenProps) {
  const t = useTexts()
  const absent = VACCINES.filter((v) => stock[v]?.state === 'Absent')
  const trips = record.kept + record.broken
  const rows: [string, string][] = [
    [t.funder.balance, `${funds.balance} XLM`],
    [t.funder.reserved, `${funds.reserved} XLM`],
    [t.funder.paid, String(slips.filter((s) => s.state === 'Paid').length)],
    [t.funder.kept, trips ? t.funder.keptOf(record.kept, trips) : t.funder.noTrip],
  ]
  return (
    <section>
      <h2 className="text-2xl font-bold">{t.funder.title}</h2>
      <dl className="mt-5 divide-y divide-ice border-y border-ice">
        {rows.map(([name, value]) => (
          <div key={name} className="flex items-baseline justify-between gap-4 py-3">
            <dt>{name}</dt>
            <dd className="text-xl font-bold whitespace-nowrap">{value}</dd>
          </div>
        ))}
      </dl>
      <h2 className="mt-10 text-2xl font-bold">{t.funder.missing}</h2>
      {absent.length ? (
        <ul className="mt-3">
          {absent.map((v) => (
            <li key={v} className="border-l-8 border-gone bg-ice px-4 py-3">
              <span className="font-bold">{t.vaccines[v]}</span> {t.funder.missingAt(t.clinic)}
              <br />
              <StockTag stock={stock[v]} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-slate">{t.funder.noneMissing}</p>
      )}
    </section>
  )
}
