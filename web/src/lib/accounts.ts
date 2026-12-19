import { Keypair } from '@stellar/stellar-sdk'
import { FRIENDBOT_URL } from './config'

export type Role = 'funder' | 'center' | 'agent' | 'parent'
export type Accounts = Record<Role, Keypair>

export async function createFunded(): Promise<Keypair> {
  const keypair = Keypair.random()
  const response = await fetch(`${FRIENDBOT_URL}?addr=${keypair.publicKey()}`)
  if (!response.ok) throw new Error(`Test network: account not funded (${response.status})`)
  return keypair
}

/** Four throwaway testnet accounts. They hold test money only. */
export async function createDemoAccounts(): Promise<Accounts> {
  const [funder, center, agent, parent] = await Promise.all([1, 2, 3, 4].map(createFunded))
  return { funder, center, agent, parent }
}
