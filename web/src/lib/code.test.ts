import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { hashCode, newCode, normalizeCode } from './code'

describe('normalizeCode', () => {
  it('accepts lowercase, spaces and a dash', () => {
    expect(normalizeCode(' 7k3qx-9mz4t ')).toBe('7K3QX9MZ4T')
  })
  it('reads O as 0, and I or L as 1', () => {
    expect(normalizeCode('OIL00-00000')).toBe('0110000000')
  })
  it.each(['', '7K3QX', '7K3QX9MZ4T1', '7K3QX-9MZ4!', '7K3QX9MZ4U'])('rejects %j', (bad) => {
    expect(() => normalizeCode(bad)).toThrow('Invalid code')
  })
})

describe('newCode', () => {
  it('is readable and survives being typed back', () => {
    const code = newCode()
    expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{5}-[0-9A-HJKMNP-TV-Z]{5}$/)
    expect(normalizeCode(code)).toBe(code.replace('-', ''))
  })
  it('does not repeat', () => {
    expect(new Set(Array.from({ length: 1000 }, newCode)).size).toBe(1000)
  })
})

describe('hashCode', () => {
  it('is the SHA-256 of the normalized code, as the contract computes it', async () => {
    const expected = createHash('sha256').update('7K3QX9MZ4T').digest('hex')
    expect(Buffer.from(await hashCode('7k3qx-9mz4t')).toString('hex')).toBe(expected)
  })
})
