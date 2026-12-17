/** Crockford base 32: no I, L, O or U, so a code survives handwriting. */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const LENGTH = 10

/** A fresh guarantee code, such as "7K3QX-9MZ4T". */
export function newCode(): string {
  // 256 is a multiple of 32, so every character is equally likely.
  const chars = Array.from(crypto.getRandomValues(new Uint8Array(LENGTH)), (b) => ALPHABET[b % 32])
  return `${chars.slice(0, 5).join('')}-${chars.slice(5).join('')}`
}

/** Reads a code as a person types it. Throws "Invalid code" if it cannot be one. */
export function normalizeCode(input: string): string {
  const code = input.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1')
  if (code.length !== LENGTH || [...code].some((c) => !ALPHABET.includes(c))) {
    throw new Error('Invalid code')
  }
  return code
}

/** The only trace of a code that is published when it is taken. */
export async function hashCode(code: string): Promise<Uint8Array> {
  const bytes = new TextEncoder().encode(normalizeCode(code))
  return new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
}

/** The way a code is shown everywhere: "7K3QX-9MZ4T". */
export function formatCode(input: string): string {
  const code = normalizeCode(input)
  return `${code.slice(0, 5)}-${code.slice(5)}`
}
