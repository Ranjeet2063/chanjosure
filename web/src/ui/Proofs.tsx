import type { Proof } from '../lib/demo'
import { explorerUrl } from '../lib/trip'

/** Every step, newest first, each one open to verification. */
export default function Proofs({ proofs }: { proofs: Proof[] }) {
  return (
    <ol reversed className="divide-y divide-ice">
      {proofs.toReversed().map(({ label, txHash }, i) => (
        <li key={txHash ?? `${label}-${i}`} className="py-2.5">
          <span className="block leading-snug">{label}</span>
          {txHash ? (
            <a href={explorerUrl(txHash)} target="_blank" rel="noreferrer" className="inline-block py-1 font-semibold text-box underline underline-offset-3">
              Check it on Stellar<span className="sr-only"> (opens a new tab)</span>
            </a>
          ) : (
            <span className="text-slate">Recorded while your connection was down</span>
          )}
        </li>
      ))}
    </ol>
  )
}
