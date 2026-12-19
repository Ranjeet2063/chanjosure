import { say, useTexts } from '../i18n'
import type { Proof } from '../lib/demo'
import { explorerUrl } from '../lib/trip'

/** Every step, newest first, each one open to verification. */
export default function Proofs({ proofs }: { proofs: Proof[] }) {
  const t = useTexts()
  return (
    <ol reversed className="divide-y divide-ice">
      {proofs.toReversed().map(({ label, txHash }, i) => (
        <li key={txHash ?? i} className="py-2.5">
          <span className="block leading-snug">{say(label, t)}</span>
          {txHash ? (
            <a href={explorerUrl(txHash)} target="_blank" rel="noreferrer" className="inline-block py-1 font-semibold text-box underline underline-offset-3">
              {t.demo.check}<span className="sr-only"> {t.newTab}</span>
            </a>
          ) : (
            <span className="text-slate">{t.demo.offline}</span>
          )}
        </li>
      ))}
    </ol>
  )
}
