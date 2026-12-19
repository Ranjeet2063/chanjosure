import { useTexts } from '../i18n'
import type { ScreenProps } from '../lib/demo'
import { CurrencyPicker, useMoney } from '../ui/Money'
import OpenSlip from '../ui/OpenSlip'

export default function Agent({ data, slips, actions, busy }: ScreenProps) {
  const t = useTexts()
  const money = useMoney()
  return (
    <section>
      <h2 className="text-2xl font-bold">{t.agent.title}</h2>
      <p className="mt-1 max-w-prose text-slate">{t.agent.intro}</p>
      {!data.agentActive && <p className="mt-3 max-w-prose font-semibold text-gone">{t.agent.suspended}</p>}
      <div className="mt-5">
        <OpenSlip data={data} slips={slips} ready="Claimable">
          {(code) => (
            <>
              <CurrencyPicker />
              <p className="mb-4 text-lg font-bold">{t.agent.give(money(data.amount))}</p>
              <button type="button" className="btn btn-main" disabled={busy || !data.agentActive} onClick={() => actions.pay(code)}>
                {t.agent.pay}
              </button>
              <p className="mt-3 text-slate">{t.money.demo}</p>
            </>
          )}
        </OpenSlip>
      </div>
      <p className="mt-8 flex max-w-sm justify-between border-y border-ice py-3">
        {t.agent.paid} <b>{data.trips.filter((trip) => trip.state === 'Paid').length}</b>
      </p>
    </section>
  )
}
