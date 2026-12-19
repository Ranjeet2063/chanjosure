import type { Role } from './accounts'

/** What another phone needs to join the same demo. */
export interface Invite {
  program: number
  /** Where this demo's history starts. */
  ledger: number
  center: string
  agent: string
  role: Role
  /** Secret of a throwaway testnet account. A caregiver needs none. */
  key?: string
}
const ROLES: readonly string[] = ['funder', 'center', 'agent', 'parent'] satisfies Role[]

/** The invitation sits after the #, so it is never sent to a server. */
export function inviteLink(page: string, { program, ledger, center, agent, role, key }: Invite): string {
  const data = JSON.stringify([program, ledger, center, agent, role, role === 'parent' ? undefined : key])
  return `${page.split(/[?#]/)[0]}#join=${btoa(data).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`
}

export function readInvite(hash: string): Invite | undefined {
  const data = hash.match(/^#join=(.+)$/)?.[1]
  if (!data) return undefined
  try {
    const [program, ledger, center, agent, role, key] = JSON.parse(atob(data.replace(/-/g, '+').replace(/_/g, '/')))
    const valid = Number.isInteger(program) && Number.isInteger(ledger) && typeof center === 'string' && typeof agent === 'string'
    if (!valid || !ROLES.includes(role) || (role !== 'parent' && typeof key !== 'string')) return undefined
    return { program, ledger, center, agent, role, key: key ?? undefined }
  } catch {
    return undefined
  }
}
