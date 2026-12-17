import { describe, expect, it, vi } from 'vitest'
import { attempt } from './attempt'

const lost = async () => { throw new TypeError('Failed to fetch') }
const quick = { tries: 3, wait: async () => {} }

describe('attempt', () => {
  it('returns the transaction when all goes well', async () => {
    const landed = vi.fn()
    expect(await attempt(async () => ({ value: 1, txHash: 'abc' }), landed, () => {}, quick)).toEqual({ txHash: 'abc' })
    expect(landed).not.toHaveBeenCalled()
  })
  it('checks the network before offering a retry when the connection drops', async () => {
    const checking = vi.fn()
    const landed = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true)
    expect(await attempt(lost, landed, checking, quick)).toEqual({ txHash: undefined })
    expect(checking).toHaveBeenCalledOnce()
  })
  it('says it is safe to retry only once the network confirms nothing happened', async () => {
    await expect(attempt(lost, async () => false, () => {}, quick)).rejects.toThrow('Not recorded')
  })
  it('does not promise anything when the network cannot be read', async () => {
    await expect(attempt(lost, lost, () => {}, quick)).rejects.toThrow('Unknown outcome')
  })
  it('passes on a refusal from the contract without checking', async () => {
    const landed = vi.fn()
    const refusal = async () => { throw new Error('HostError: Error(Contract, #8)') }
    await expect(attempt(refusal, landed, () => {}, quick)).rejects.toThrow('#8')
    expect(landed).not.toHaveBeenCalled()
  })
})
