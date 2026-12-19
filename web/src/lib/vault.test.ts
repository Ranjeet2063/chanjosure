import { describe, expect, it } from 'vitest'
import { goodPin, seal, tries, unseal } from './vault'

describe('vault', () => {
  it('opens with the right PIN only', async () => {
    const box = await seal('SSECRET', '480213', 1000)
    expect(JSON.stringify(box)).not.toContain('SSECRET')
    expect(await unseal(box, '480213')).toBe('SSECRET')
    await expect(unseal(box, '480214')).rejects.toThrow('Wrong PIN')
  })
  it('never seals twice the same way', async () => {
    const [a, b] = await Promise.all([seal('S', '480213', 1000), seal('S', '480213', 1000)])
    expect(a.data).not.toBe(b.data)
  })
})

it('refuses PINs anyone would try first', () => {
  for (const pin of ['', '12345', '1234567', '12a456', '111111', '123456', '654321']) expect(goodPin(pin), pin).toBe(false)
  expect(goodPin('480213')).toBe(true)
})

it('makes a thief wait longer after each five mistakes', () => {
  let t = tries(undefined, 0)
  for (let i = 0; i < 4; i++) t = tries(t, 0)
  expect(t).toEqual({ count: 5, until: 60_000 })
  for (let i = 0; i < 5; i++) t = tries(t, 60_000)
  expect(t).toEqual({ count: 10, until: 60_000 + 300_000 })
})
