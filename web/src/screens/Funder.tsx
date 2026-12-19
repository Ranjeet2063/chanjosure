import StockTag from '../ui/StockTag'
import { CLINIC_NAME, type ScreenProps, VACCINES } from '../lib/demo'

export default function Funder({ data: { funds, record, stock, slips } }: ScreenProps) {
  const absent = VACCINES.filter((v) => stock[v.id]?.state === 'Absent')
  const trips = record.kept + record.broken
  const rows: [string, string][] = [
    ['In the fund', `${funds.balance} XLM`],
    ['Held for codes in progress', `${funds.reserved} XLM`],
    ['Trips paid back', String(slips.filter((s) => s.state === 'Paid').length)],
    ['Trips where the vaccine was there', trips ? `${record.kept} of ${trips}` : 'No trip yet'],
  ]
  return (
    <section>
      <h2 className="text-2xl font-bold">Where the money goes</h2>
      <dl className="mt-5 divide-y divide-ice border-y border-ice">
        {rows.map(([name, value]) => (
          <div key={name} className="flex items-baseline justify-between gap-4 py-3">
            <dt>{name}</dt>
            <dd className="text-xl font-bold whitespace-nowrap">{value}</dd>
          </div>
        ))}
      </dl>
      <h2 className="mt-10 text-2xl font-bold">Vaccines missing now</h2>
      {absent.length ? (
        <ul className="mt-3">
          {absent.map((v) => (
            <li key={v.id} className="border-l-8 border-gone bg-ice px-4 py-3">
              <span className="font-bold">{v.name}</span> at {CLINIC_NAME}
              <br />
              <StockTag stock={stock[v.id]} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-slate">No stockout reported.</p>
      )}
    </section>
  )
}
