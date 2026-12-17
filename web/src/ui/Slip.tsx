import { CLINIC_NAME, type Slip as SlipData, vaccineName } from '../lib/demo'

const STAMPS: Partial<Record<SlipData['state'], string>> = {
  Vaccinated: 'Vaccinated',
  Claimable: 'No vaccine',
  Paid: 'Refunded',
  Expired: 'Expired',
}
const NOTES: Record<SlipData['state'], string> = {
  Reserved: 'Good for one trip, for 24 hours.',
  Vaccinated: 'The promise was kept. Nothing to pay.',
  Claimable: 'Collect your transport money within 7 days.',
  Paid: 'Transport paid back.',
  Expired: 'Not used in time.',
}

/** The guarantee as the caregiver carries it: a code on paper. */
export default function Slip({ slip }: { slip: Omit<SlipData, 'deadline'> }) {
  const stamp = STAMPS[slip.state]
  return (
    <div className="slip">
      <div className="flex items-start justify-between gap-3">
        <p className="leading-snug">
          <span className="font-bold">{vaccineName(slip.vaccine)} vaccine</span>
          <br />
          {CLINIC_NAME}
        </p>
        {stamp && (
          <span key={stamp} className="stamp shrink-0">
            {stamp}
          </span>
        )}
      </div>
      <p className="mt-3 border-y border-card-line py-2 font-code text-[1.75rem] leading-none font-bold tracking-wide whitespace-nowrap">
        {slip.code}
      </p>
      <p className="mt-2">{NOTES[slip.state]}</p>
    </div>
  )
}
