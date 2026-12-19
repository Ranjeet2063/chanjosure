import { expect, it } from 'vitest'
import { inviteLink, readInvite } from './invite'

const invite = { program: 12, ledger: 345, center: 'GCENTER', agent: 'GAGENT', role: 'center' as const, key: 'SKEY' }

it('carries a role to another phone, after the # that is never sent to a server', () => {
  const link = inviteLink('https://example.org/chanjosure/?a=1#old', invite)
  expect(link.startsWith('https://example.org/chanjosure/#join=')).toBe(true)
  expect(readInvite(new URL(link).hash)).toEqual(invite)
})
it('gives a caregiver no key at all', () => {
  const link = inviteLink('https://example.org/', { ...invite, role: 'parent' })
  expect(readInvite(new URL(link).hash)).toEqual({ ...invite, role: 'parent', key: undefined })
})
it('ignores a broken link', () => {
  for (const hash of ['', '#join=', '#join=%%%', `#join=${btoa('{"p":"x"}')}`, '#other']) expect(readInvite(hash)).toBeUndefined()
})
