import { useTexts, vaccineName } from '../i18n'
import type { Slip as SlipData } from '../lib/demo'

type Shown = Pick<SlipData['trip'], 'state' | 'vaccines' | 'children'>

/** The guarantee as the family carries it: a code on paper. */
export default function Slip({ slip: { code, trip } }: { slip: { code?: string; trip: Shown } }) {
  const t = useTexts()
  const stamp = t.slip.stamps[trip.state]
  return (
    <div className="slip">
      <div className="flex items-start justify-between gap-3">
        <p className="leading-snug">
          <span className="font-bold">{t.slip.children(trip.children)}</span>
          <br />
          {t.clinic}
        </p>
        {stamp && (
          <span key={trip.state} className="stamp shrink-0">
            {stamp}
          </span>
        )}
      </div>
      {code && (
        <p className="mt-3 border-y border-card-line py-2 font-code text-[1.75rem] leading-none font-bold tracking-wide whitespace-nowrap">
          {code}
        </p>
      )}
      <p className="mt-2 font-semibold">{trip.vaccines.map((v) => vaccineName(v, t)).join(', ')}</p>
      <p className="mt-1">{t.slip.notes[trip.state]}</p>
    </div>
  )
}
