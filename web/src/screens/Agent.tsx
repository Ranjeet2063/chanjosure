import { useTexts } from '../i18n'
import { REFUND, type ScreenProps } from '../lib/demo'
import CodeForm from '../ui/CodeForm'

export default function Agent({ data, actions, busy }: ScreenProps) {
  const t = useTexts()
  return (
    <section>
      <h2 className="text-2xl font-bold">{t.agent.title}</h2>
      <p className="mt-1 max-w-prose text-slate">
        {t.agent.intro(REFUND)}
      </p>
      <div className="mt-5">
        <CodeForm offered={data.slips.filter((s) => s.state === 'Claimable')}>
          {(withCode) => (
            <button type="button" className="btn btn-main" disabled={busy} onClick={withCode(actions.pay)}>
              {t.agent.pay}
            </button>
          )}
        </CodeForm>
      </div>
    </section>
  )
}
