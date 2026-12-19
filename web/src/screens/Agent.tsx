import { useTexts } from '../i18n'
import { getCode } from '../lib/trip'
import { CurrencyPicker, useMoney } from '../ui/Money'
import OpenSlip from '../ui/OpenSlip'
import type { SpaceProps } from './Space'

export default function Agent({ state, client, sending }: SpaceProps) {
  const t = useTexts()
  const money = useMoney()
  const pay = async (code: string, done: () => void) => {
    const landed = async () => (await getCode(state.id, code)).state === 'Paid'
    if (await sending.act(['paid', state.amount], async () => (await client()).redeem(state.id, code), landed)) done()
  }
  return (
    <section>
      <h2 className="text-2xl font-bold">{t.agent.title}</h2>
      <p className="mt-1 mb-5 max-w-prose text-slate">{t.agent.intro}</p>
      <OpenSlip program={state.id} centers={state.centers} ready="Claimable">
        {(code, _, done) => (
          <>
            <CurrencyPicker />
            <p className="mb-4 text-lg font-bold">{t.agent.give(money(state.amount))}</p>
            <button type="button" className="btn btn-main" disabled={Boolean(sending.busy)} onClick={() => void pay(code, done)}>
              {t.agent.pay}
            </button>
            <p className="mt-3 text-slate">{t.money.demo}</p>
          </>
        )}
      </OpenSlip>
    </section>
  )
}
