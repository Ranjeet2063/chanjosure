import { Keypair } from '@stellar/stellar-sdk'
import { FRIENDBOT_URL } from './config'

/** A new testnet account, with free test money to pay network fees. */
export async function createFunded(): Promise<Keypair> {
  const keypair = Keypair.random()
  const response = await fetch(`${FRIENDBOT_URL}?addr=${keypair.publicKey()}`)
  if (!response.ok) throw new Error(`Test network: account not funded (${response.status})`)
  return keypair
}
