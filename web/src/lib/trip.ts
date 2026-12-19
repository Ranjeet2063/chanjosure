import { Keypair } from '@stellar/stellar-sdk'
import { Client, basicNodeSigner } from '@stellar/stellar-sdk/contract'
import { hashCode, normalizeCode } from './code'
import { CONTRACT_ID, PASSPHRASE, RPC_URL, TOKEN_ID } from './config'

export type Stock = 'Available' | 'Absent' | 'Unconfirmed'
export type CodeState = 'Reserved' | 'Vaccinated' | 'Claimable' | 'Paid' | 'Expired'
export interface StockInfo {
  state: Stock
  /** Last announcement, or first day of the stockout. Milliseconds since 1970. */
  since: number
}
export interface Done<T> {
  value: T
  txHash: string
}
export interface CodeInfo {
  center: string
  vaccine: string
  state: CodeState
  deadline: Date
}

const STROOPS = 10_000_000
export const toStroops = (xlm: number): bigint => BigInt(Math.round(xlm * STROOPS))
export const fromStroops = (stroops: bigint): number => Number(stroops) / STROOPS
export const explorerUrl = (txHash: string): string => `https://stellar.expert/explorer/testnet/tx/${txHash}`

interface Result<T> {
  unwrap(): T
}
interface Tx<T> {
  simulation?: object
  result?: Result<T>
  signAndSend(): Promise<{
    result: Result<T>
    sendTransactionResponse?: { hash: string }
    getTransactionResponse?: { status: string }
  }>
}

/** Throws the contract's own error, found before anything is sent. */
function checkSimulation(tx: { simulation?: object }): void {
  const { error } = (tx.simulation ?? {}) as { error?: string }
  if (error) throw new Error(error)
}

/** Sends a transaction and waits until the network has accepted it. */
export async function submit<T>(tx: Tx<T>): Promise<Done<T>> {
  checkSimulation(tx)
  const sent = await tx.signAndSend()
  const txHash = sent.sendTransactionResponse?.hash
  if (!txHash || sent.getTransactionResponse?.status !== 'SUCCESS') {
    throw new Error(`Transaction ${txHash ?? ''} did not succeed`)
  }
  return { value: sent.result.unwrap(), txHash }
}

/** An unsent transaction dies after this, so it cannot land long after an error. */
const TIMEOUT = { timeoutInSeconds: 45 }

type Call = (args: Record<string, unknown>, options?: typeof TIMEOUT) => Promise<Tx<never>>
type Contract = Record<string, Call>

let reader: Promise<Contract> | undefined
const options = { contractId: CONTRACT_ID, networkPassphrase: PASSPHRASE, rpcUrl: RPC_URL }

async function read<T>(method: string, args: Record<string, unknown>): Promise<T> {
  reader ??= Client.from<Contract>(options)
  // A failed first load must not block every later read.
  const contract = await reader.catch((e) => {
    reader = undefined
    throw e
  })
  const tx = await contract[method](args)
  checkSimulation(tx)
  return tx.result as T
}

type Tagged<T extends string> = { tag: T }

export async function getStock(program: number, center: string, vaccine: string): Promise<StockInfo> {
  const raw = await read<{ state: Tagged<Stock>; since: bigint }>('stock', { program, center, vaccine })
  return { state: raw.state.tag, since: Number(raw.since) * 1000 }
}

/** Amounts in test XLM. */
export async function getFunds(program: number): Promise<{ balance: number; reserved: number }> {
  const funds = (await read<Result<{ balance: bigint; reserved: bigint }>>('funds', { program })).unwrap()
  return { balance: fromStroops(funds.balance), reserved: fromStroops(funds.reserved) }
}

export async function getCode(program: number, code: string): Promise<CodeInfo> {
  type Raw = { center: string; vaccine: string; state: Tagged<CodeState>; deadline: bigint }
  const raw = (await read<Result<Raw>>('code', { program, code_hash: await hashCode(code) })).unwrap()
  return { ...raw, state: raw.state.tag, deadline: new Date(Number(raw.deadline) * 1000) }
}

export const getRecord = (program: number, center: string) =>
  read<{ kept: number; broken: number }>('record', { program, center })

/** Everything one account can do. The contract decides what is allowed. */
export async function trip(signer: Keypair) {
  const me = signer.publicKey()
  const contract = await Client.from<Contract>({
    ...options,
    publicKey: me,
    ...basicNodeSigner(signer, PASSPHRASE),
  })
  const send = async <T = void>(method: string, args: Record<string, unknown>) =>
    submit((await contract[method](args, TIMEOUT)) as Tx<T>)

  return {
    createProgram: (amount: number, dailyCap: number) =>
      send<number>('create_program', { admin: me, token: TOKEN_ID, amount: toStroops(amount), daily_cap: dailyCap }),
    addCenter: (program: number, center: string, name: string) => send('add_center', { program, center, name }),
    addAgent: (program: number, agent: string) => send('add_agent', { program, agent }),
    fund: (program: number, amount: number) => send('fund', { program, from: me, amount: toStroops(amount) }),
    confirm: (program: number, vaccine: string, available: boolean) =>
      send('confirm', { program, center: me, vaccine, available }),
    takeCode: async (program: number, center: string, vaccine: string, code: string) =>
      send('take_code', { program, center, vaccine, code_hash: await hashCode(code) }),
    markVaccinated: async (program: number, code: string) =>
      send('mark_vaccinated', { program, center: me, code_hash: await hashCode(code) }),
    markWastedTrip: async (program: number, code: string) =>
      send('mark_wasted_trip', { program, center: me, code_hash: await hashCode(code) }),
    redeem: (program: number, code: string) =>
      send<bigint>('redeem', { program, agent: me, code: new TextEncoder().encode(normalizeCode(code)) }),
    expire: async (program: number, code: string) =>
      send('expire', { program, code_hash: await hashCode(code) }),
  }
}
export type TripClient = Awaited<ReturnType<typeof trip>>
