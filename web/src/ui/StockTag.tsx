import { useTexts } from '../i18n'
import { stockText } from '../lib/stock'
import type { StockInfo } from '../lib/trip'

const COLOR = { Available: 'text-there', Absent: 'text-gone', Unconfirmed: 'text-slate', NotOffered: 'text-slate' }

export default function StockTag({ stock }: { stock?: StockInfo }) {
  return <span className={`font-bold ${COLOR[stock?.state ?? 'Unconfirmed']}`}>{stockText(stock, Date.now(), useTexts())}</span>
}
