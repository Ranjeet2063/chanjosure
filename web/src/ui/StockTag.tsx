import type { Stock } from '../lib/trip'

const LOOK: Record<Stock, [text: string, style: string]> = {
  Available: ['Available', 'text-there'],
  Absent: ['Absent', 'text-gone'],
  Unconfirmed: ['Not confirmed today', 'text-slate'],
}

export default function StockTag({ stock = 'Unconfirmed' }: { stock?: Stock }) {
  const [text, style] = LOOK[stock]
  return <span className={`font-bold ${style}`}>{text}</span>
}
