export interface Link {
  program: number
  /** Only for trial members: the key of a throwaway testnet account. */
  secret?: string
}
const base = (page: string) => page.split(/[?#]/)[0]

/** For families and for people who want to register. It holds no key. */
export const programLink = (page: string, program: number): string => `${base(page)}#p=${program}`

/** Opens a trial member. What follows the # is never sent to a server. */
export const trialLink = (page: string, program: number, secret: string): string =>
  `${base(page)}#trial=${btoa(JSON.stringify([program, secret])).replace(/=+$/, '')}`

export function readLink(hash: string): Link | undefined {
  const valid = (n: unknown): n is number => Number.isInteger(n) && (n as number) > 0
  const [, kind, value] = hash.match(/^#(p|trial)=(.+)$/) ?? []
  if (kind === 'p') return valid(Number(value)) ? { program: Number(value) } : undefined
  if (kind !== 'trial') return undefined
  try {
    const [program, secret] = JSON.parse(atob(value))
    return valid(program) && typeof secret === 'string' ? { program, secret } : undefined
  } catch {
    return undefined
  }
}
