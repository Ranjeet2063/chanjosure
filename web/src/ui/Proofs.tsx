import { say, useTexts } from '../i18n'
import type { Line } from '../lib/history'
import { type Center, checkCode } from '../lib/registry'
import { explorerUrl } from '../lib/trip'

/** Recent steps, newest first, each one open to verification. */
export default function Proofs({ lines, centers = [] }: { lines: Line[]; centers?: Center[] }) {
  const t = useTexts()
  return (
    <section>
      <h2 className="text-xl font-bold">{t.space.proofs}</h2>
      {!lines.length && <p className="mt-2 text-slate">{t.space.noProof}</p>}
      <ol reversed className="divide-y divide-ice">
        {lines.toReversed().map(({ label, txHash, center, by }) => {
          const clinic = label[0] !== 'center' && centers.find((c) => c.id === center)?.name
          const detail = [clinic, by && t.space.by(checkCode(by))].filter(Boolean).join(', ')
          return (
            <li key={txHash} className="py-2.5">
              <span className="block leading-snug">{say(label, t)}</span>
              {detail && <span className="block leading-snug text-slate">{detail}</span>}
              <a href={explorerUrl(txHash)} target="_blank" rel="noreferrer" className="inline-block py-1 font-semibold text-box underline underline-offset-3">
                {t.space.check}
                <span className="sr-only"> {t.newTab}</span>
              </a>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
