/** Same numbers as `Error` in the contract. */
const CONTRACT_ERRORS: Record<number, string> = {
  1: 'We could not find this code or program.',
  2: 'This account is not approved for this action.',
  3: 'The amount must be more than zero.',
  4: 'This vaccine is not confirmed as available right now.',
  5: 'This clinic has given all its codes for today.',
  6: 'The fund cannot cover another trip right now.',
  7: 'This code already exists. Take a new one.',
  8: 'This code was already used, or is not ready for this step.',
  9: 'This code is too old to be used.',
  10: 'This code is still valid, so it cannot be closed yet.',
}

const text = (e: unknown): string => (e instanceof Error ? e.message : '')

export function contractErrorCode(e: unknown): number | undefined {
  const match = text(e).match(/Error\(Contract, #(\d+)\)/)
  return match ? Number(match[1]) : undefined
}

/** A sentence a clinic worker or a caregiver can act on. */
export function errorMessage(e: unknown): string {
  const known = CONTRACT_ERRORS[contractErrorCode(e) ?? 0]
  if (known) return known
  if (text(e) === 'Invalid code') return 'This code is not valid. Check the 10 characters.'
  if (text(e) === 'Not recorded') return 'The connection dropped and nothing was recorded. You can safely try again.'
  if (text(e) === 'Unknown outcome') {
    return 'The connection dropped and we cannot read the network yet. Wait for your connection, then refresh this page.'
  }
  if (/fetch|network|timeout|timed out/i.test(text(e))) {
    return 'The test network did not answer. Check your connection and try again.'
  }
  return 'Something went wrong. Please try again.'
}
