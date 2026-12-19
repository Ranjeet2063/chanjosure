import type { Role } from './registry'

/** A secret locked with a PIN. */
export interface Box {
  salt: string
  iv: string
  data: string
  rounds: number
}
/** An account kept on this phone. Its secret never leaves it. */
export interface Account {
  address: string
  program: number
  programName: string
  role: Role
  box: Box
}
export interface Tries {
  count: number
  /** No new try before this moment. */
  until: number
}

const ACCOUNTS = 'chanjosure-accounts'
const TRIES = 'chanjosure-tries'
const ROUNDS = 600_000
const MINUTE = 60_000

const pack = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes))
const unpack = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0))

async function keyFrom(pin: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<CryptoKey> {
  const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, raw, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

export async function seal(secret: string, pin: string, rounds = ROUNDS): Promise<Box> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFrom(pin, salt, rounds), new TextEncoder().encode(secret))
  return { salt: pack(salt), iv: pack(iv), data: pack(new Uint8Array(data)), rounds }
}

export async function unseal({ salt, iv, data, rounds }: Box, pin: string): Promise<string> {
  const key = await keyFrom(pin, unpack(salt), rounds)
  try {
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unpack(iv) }, key, unpack(data)))
  } catch {
    throw new Error('Wrong PIN')
  }
}

/** Six digits, but not the ones anyone would try first. */
export function goodPin(pin: string): boolean {
  if (!/^\d{6}$/.test(pin)) return false
  const steps = new Set([...pin].slice(1).map((d, i) => Number(d) - Number(pin[i])))
  return !(steps.size === 1 && [0, 1, -1].includes([...steps][0]))
}

/** After every five mistakes, a longer wait: 1 minute, 5 minutes, then 30. */
export function tries(last: Tries | undefined, now: number): Tries {
  const count = (last?.count ?? 0) + 1
  if (count % 5) return { count, until: 0 }
  return { count, until: now + [1, 5, 30][Math.min(count / 5, 3) - 1] * MINUTE }
}

function read<T>(key: string, empty: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') ?? empty
  } catch {
    return empty
  }
}

export const accounts = (): Account[] => read<Account[]>(ACCOUNTS, [])
/** Throws when the phone refuses to keep it: an account lost at once would be useless. */
export function keepAccount(account: Account): void {
  localStorage.setItem(ACCOUNTS, JSON.stringify([...accounts().filter((a) => a.address !== account.address), account]))
}
export const forgetAccount = (address: string): void =>
  localStorage.setItem(ACCOUNTS, JSON.stringify(accounts().filter((a) => a.address !== address)))

/** Opens an account with its PIN, and slows down anyone guessing. */
export async function openAccount(account: Account, pin: string): Promise<string> {
  const all = read<Record<string, Tries>>(TRIES, {})
  const last = all[account.address]
  if (last && Date.now() < last.until) throw new Error('Locked')
  try {
    const secret = await unseal(account.box, pin)
    delete all[account.address]
    localStorage.setItem(TRIES, JSON.stringify(all))
    return secret
  } catch (e) {
    all[account.address] = tries(last, Date.now())
    localStorage.setItem(TRIES, JSON.stringify(all))
    throw all[account.address].until ? new Error('Locked') : e
  }
}
