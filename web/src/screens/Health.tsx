import { useTexts } from '../i18n'
import { type ScreenProps, VACCINES } from '../lib/demo'
import CodeForm from '../ui/CodeForm'
import StockTag from '../ui/StockTag'

export default function Health({ data, actions, busy }: ScreenProps) {
  const t = useTexts()
  const waiting = data.slips.filter((s) => s.state === 'Reserved')
  const today = (
    <section key="today">
      <h2 className="text-2xl font-bold">{t.health.title}</h2>
      <p className="mt-1 max-w-prose text-slate">{t.health.intro}</p>
      <ul className="mt-5 divide-y divide-ice border-y border-ice">
        {VACCINES.map((id) => (
          <li key={id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
            <span>
              <span className="block text-lg font-bold">{t.vaccines[id]}</span>
              <StockTag stock={data.stock[id]} />
            </span>
            <span className="flex gap-2">
              <button type="button" className="btn" disabled={busy} aria-label={t.health.isAvailable(t.vaccines[id])} onClick={() => actions.announce(id, true)}>
                {t.health.available}
              </button>
              <button type="button" className="btn" disabled={busy} aria-label={t.health.isAbsent(t.vaccines[id])} onClick={() => actions.announce(id, false)}>
                {t.health.absent}
              </button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
  const arrival = (
    <section key="arrival">
      <h2 className="text-2xl font-bold">{t.health.arrival}</h2>
      <div className="mt-4">
        <CodeForm offered={waiting}>
          {(withCode) => (
            <>
              <button type="button" className="btn btn-main" disabled={busy} onClick={withCode(actions.markVaccinated)}>
                {t.health.vaccinated}
              </button>
              <button type="button" className="btn" disabled={busy} onClick={withCode(actions.markNoVaccine)}>
                {t.health.noVaccine}
              </button>
            </>
          )}
        </CodeForm>
        <p className="mt-3 max-w-prose text-slate">{t.health.note}</p>
      </div>
    </section>
  )
  // A person at the desk comes before the daily list.
  return <div className="space-y-12">{waiting.length ? [arrival, today] : [today, arrival]}</div>
}
