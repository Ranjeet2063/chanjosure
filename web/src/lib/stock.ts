import { en, type Texts } from '../i18n'
import type { StockInfo } from './trip'

const DAY = 86_400_000

/** One vaccine's status, in the words a caregiver needs. */
export function stockText(info: StockInfo | undefined, now = Date.now(), t: Texts = en): string {
  if (info?.state === 'Available') return t.stock.available
  if (info?.state === 'NotOffered') return t.stock.notOffered
  if (info?.state !== 'Absent') return t.stock.unconfirmed
  const days = Math.floor((now - info.since) / DAY)
  if (days < 1) return t.stock.missingToday
  return t.stock.missingFor(days)
}
