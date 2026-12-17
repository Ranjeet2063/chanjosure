import { contractErrorCode } from './errors'

/** Longer than a transaction stays valid, so a "no" at the end is final. */
const POLICY = { tries: 18, wait: () => new Promise<void>((done) => setTimeout(done, 3000)) }

/**
 * Runs a transaction. If the answer is lost on the way, reads the network to
 * learn what really happened before letting anyone try again.
 */
export async function attempt(
  run: () => Promise<{ txHash: string }>,
  landed: () => Promise<boolean>,
  onChecking: () => void,
  { tries, wait } = POLICY,
): Promise<{ txHash?: string }> {
  try {
    const { txHash } = await run()
    return { txHash }
  } catch (e) {
    if (contractErrorCode(e) !== undefined) throw e
    onChecking()
    let readable = false
    for (let i = 0; i < tries; i++) {
      try {
        if (await landed()) return { txHash: undefined }
        readable = true
      } catch {
        readable = false
      }
      await wait()
    }
    throw new Error(readable ? 'Not recorded' : 'Unknown outcome')
  }
}
