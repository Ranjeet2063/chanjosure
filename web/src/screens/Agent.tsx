import { REFUND, type ScreenProps } from '../lib/demo'
import CodeForm from '../ui/CodeForm'

export default function Agent({ data, actions, busy }: ScreenProps) {
  return (
    <section>
      <h2 className="text-2xl font-bold">Pay back a wasted trip</h2>
      <p className="mt-1 max-w-prose text-slate">
        Type the code. You receive {REFUND} XLM at once and give the caregiver the same value, in cash or mobile money.
      </p>
      <div className="mt-5">
        <CodeForm offered={data.slips.filter((s) => s.state === 'Claimable')}>
          {(withCode) => (
            <button type="button" className="btn btn-main" disabled={busy} onClick={withCode(actions.pay)}>
              Pay transport
            </button>
          )}
        </CodeForm>
      </div>
    </section>
  )
}
