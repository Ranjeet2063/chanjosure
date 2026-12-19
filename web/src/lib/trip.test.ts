import { describe, expect, it, vi } from 'vitest'
import { contractErrorCode } from './errors'
import { explorerUrl, fromStroops, submit, toStroops, retry } from './trip'

const ok = <T,>(value: T) => ({ unwrap: () => value })
const sent = (status: string) => ({
  result: ok(10n),
  sendTransactionResponse: { hash: 'abc123' },
  getTransactionResponse: { status },
})

describe('submit', () => {
  it('returns the value and the transaction hash', async () => {
    const tx = { simulation: {}, signAndSend: async () => sent('SUCCESS') }
    expect(await submit(tx)).toEqual({ value: 10n, txHash: 'abc123' })
  })
  it('does not send a transaction that the contract would refuse', async () => {
    let sends = 0
    const tx = {
      simulation: { error: 'HostError: Error(Contract, #4)' },
      signAndSend: async () => (sends++, sent('SUCCESS')),
    }
    const error = await submit(tx).catch((e) => e)
    expect(contractErrorCode(error)).toBe(4)
    expect(sends).toBe(0)
  })
  it('does not report a failed transaction as done', async () => {
    const tx = { simulation: {}, signAndSend: async () => sent('FAILED') }
    await expect(submit(tx)).rejects.toThrow()
  })
})

describe('amounts', () => {
  it('converts test XLM to and from stroops', () => {
    expect(toStroops(10)).toBe(100_000_000n)
    expect(toStroops(0.5)).toBe(5_000_000n)
    expect(fromStroops(100_000_000n)).toBe(10)
  })
})

it('links to the public explorer', () => {
  expect(explorerUrl('abc123')).toBe('https://stellar.expert/explorer/testnet/tx/abc123')
})

describe('retry', () => {
  const sent = (status: string, value = 1) => ({
    signAndSend: async () => ({ result: { unwrap: () => value }, sendTransactionResponse: { hash: 'h' }, getTransactionResponse: { status } }),
  })
  it('builds the transaction again when someone else changed the registry first', async () => {
    const build = vi.fn().mockResolvedValueOnce(sent('FAILED')).mockResolvedValueOnce(sent('SUCCESS', 2))
    expect(await retry(build)).toEqual({ value: 2, txHash: 'h' })
  })
  it('never sends again when the outcome is unknown, or when the contract refuses', async () => {
    const lost = vi.fn().mockResolvedValue(sent('NOT_FOUND'))
    await expect(retry(lost)).rejects.toThrow()
    expect(lost).toHaveBeenCalledTimes(1)
    const refused = vi.fn().mockResolvedValue({ ...sent('SUCCESS'), simulation: { error: 'Error(Contract, #2)' } })
    await expect(retry(refused)).rejects.toThrow('#2')
    expect(refused).toHaveBeenCalledTimes(1)
  })
  it('gives up after three failures', async () => {
    const build = vi.fn().mockResolvedValue(sent('FAILED'))
    await expect(retry(build)).rejects.toThrow()
    expect(build).toHaveBeenCalledTimes(3)
  })
})
