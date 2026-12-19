import type { StockInfo } from './trip'

const DAY = 86_400_000

/** One vaccine's status, in the words a caregiver needs. */
export function stockText(info: StockInfo | undefined, now = Date.now()): string {
  if (info?.state === 'Available') return 'Available today'
  if (info?.state !== 'Absent') return 'Not confirmed today'
  const days = Math.floor((now - info.since) / DAY)
  if (days < 1) return 'Missing since today'
  return `Missing for ${days} day${days > 1 ? 's' : ''}`
}
