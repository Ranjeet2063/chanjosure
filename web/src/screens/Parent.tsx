import { CLINIC_NAME, type ScreenProps, VACCINES } from '../lib/demo'
import StockTag from '../ui/StockTag'

export default function Parent({ data, actions, busy }: ScreenProps) {
  return (
    <section>
      <h2 className="text-2xl font-bold">Is the vaccine there today?</h2>
      <p className="mt-1 max-w-prose text-slate">
        {CLINIC_NAME}. If you pay for transport, take a code before you leave. If the vaccine is missing when you arrive, your fare is paid back.
      </p>
      <ul className="mt-5 divide-y divide-ice border-y border-ice">
        {VACCINES.map(({ id, name }) => (
          <li key={id} className="flex min-h-18 flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
            <span>
              <span className="block text-lg font-bold">{name}</span>
              <StockTag stock={data.stock[id]} />
            </span>
            {data.stock[id]?.state === 'Available' && (
              <button type="button" className="btn btn-main" disabled={busy} aria-label={`Get a code for ${name}`} onClick={() => actions.take(id)}>
                Get a code
              </button>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-4 max-w-prose text-slate">Walking to the clinic? Just check the list, you do not need a code. No phone? A community health worker can check and write the code for you.</p>
    </section>
  )
}
