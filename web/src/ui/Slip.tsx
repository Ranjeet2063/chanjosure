import { useTexts } from '../i18n'
import type { Slip as SlipData } from '../lib/demo'

/** The guarantee as the caregiver carries it: a code on paper. */
export default function Slip({ slip }: { slip: Omit<SlipData, 'deadline'> }) {
  const t = useTexts()
  const stamp = t.slip.stamps[slip.state]
  return (
    <div className="slip">
      <div className="flex items-start justify-between gap-3">
        <p className="leading-snug">
          <span className="font-bold">{t.slip.vaccine(t.vaccines[slip.vaccine] ?? slip.vaccine)}</span>
          <br />
          {t.clinic}
        </p>
        {stamp && (
          <span key={slip.state} className="stamp shrink-0">
            {stamp}
          </span>
        )}
      </div>
      <p className="mt-3 border-y border-card-line py-2 font-code text-[1.75rem] leading-none font-bold tracking-wide whitespace-nowrap">
        {slip.code}
      </p>
      <p className="mt-2">{t.slip.notes[slip.state]}</p>
    </div>
  )
}
