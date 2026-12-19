import { useTexts } from '../i18n'
import { type ScreenProps, VACCINES } from '../lib/demo'
import StockTag from '../ui/StockTag'

export default function Parent({ data, actions, busy }: ScreenProps) {
  const t = useTexts()
  return (
    <section>
      <h2 className="text-2xl font-bold">{t.parent.title}</h2>
      <p className="mt-1 max-w-prose text-slate">
        {t.clinic}. {t.parent.intro}
      </p>
      <ul className="mt-5 divide-y divide-ice border-y border-ice">
        {VACCINES.map((id) => (
          <li key={id} className="flex min-h-18 flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
            <span>
              <span className="block text-lg font-bold">{t.vaccines[id]}</span>
              <StockTag stock={data.stock[id]} />
            </span>
            {data.stock[id]?.state === 'Available' && (
              <button type="button" className="btn btn-main" disabled={busy} aria-label={t.parent.takeFor(t.vaccines[id])} onClick={() => actions.take(id)}>
                {t.parent.take}
              </button>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-4 max-w-prose text-slate">{t.parent.note}</p>
    </section>
  )
}
