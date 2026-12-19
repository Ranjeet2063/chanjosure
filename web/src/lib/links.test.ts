import { expect, it } from 'vitest'
import { programLink, readLink, trialLink } from './links'

const page = 'https://example.org/chanjosure/?a=1#old'
const read = (link: string) => readLink(new URL(link).hash)

it('shares a program without any key', () => {
  expect(programLink(page, 12)).toBe('https://example.org/chanjosure/#p=12')
  expect(read(programLink(page, 12))).toEqual({ program: 12 })
})
it('opens a trial member in another tab', () => {
  const link = trialLink(page, 12, 'SKEY')
  expect(link.startsWith('https://example.org/chanjosure/#trial=')).toBe(true)
  expect(read(link)).toEqual({ program: 12, secret: 'SKEY' })
})
it('ignores a broken link', () => {
  for (const hash of ['', '#p=', '#p=abc', '#p=-1', '#p=0', '#trial=%%', `#trial=${btoa('{}')}`]) expect(readLink(hash), hash).toBeUndefined()
})
