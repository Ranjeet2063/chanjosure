import { type ScreenProps, VACCINES } from '../lib/demo'
import CodeForm from '../ui/CodeForm'
import StockTag from '../ui/StockTag'

export default function Health({ data, actions, busy }: ScreenProps) {
  const waiting = data.slips.filter((s) => s.state === 'Reserved')
  const today = (
    <section key="today">
      <h2 className="text-2xl font-bold">Today’s vaccines</h2>
      <p className="mt-1 max-w-prose text-slate">Tap once on vaccination days. “Available” lasts 24 hours. “Absent” stays until the vaccine is back, so there is nothing to repeat.</p>
      <ul className="mt-5 divide-y divide-ice border-y border-ice">
        {VACCINES.map(({ id, name }) => (
          <li key={id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
            <span>
              <span className="block text-lg font-bold">{name}</span>
              <StockTag stock={data.stock[id]} />
            </span>
            <span className="flex gap-2">
              <button type="button" className="btn" disabled={busy} aria-label={`${name} is available`} onClick={() => actions.announce(id, true)}>
                Available
              </button>
              <button type="button" className="btn" disabled={busy} aria-label={`${name} is absent`} onClick={() => actions.announce(id, false)}>
                Absent
              </button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
  const arrival = (
    <section key="arrival">
      <h2 className="text-2xl font-bold">A caregiver arrives with a slip</h2>
      <div className="mt-4">
        <CodeForm offered={waiting}>
          {(withCode) => (
            <>
              <button type="button" className="btn btn-main" disabled={busy} onClick={withCode(actions.markVaccinated)}>
                Vaccinated
              </button>
              <button type="button" className="btn" disabled={busy} onClick={withCode(actions.markNoVaccine)}>
                No vaccine
              </button>
            </>
          )}
        </CodeForm>
        <p className="mt-3 max-w-prose text-slate">“No vaccine” opens the refund and dates the stockout for everyone, so the delay in supply is visible.</p>
      </div>
    </section>
  )
  // A person at the desk comes before the daily list.
  return <div className="space-y-12">{waiting.length ? [arrival, today] : [today, arrival]}</div>
}
