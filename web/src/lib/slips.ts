import { Keypair } from '@stellar/stellar-sdk'
import { useCallback, useEffect, useState } from 'react'
import { createFunded } from './accounts'
import { type CodeInfo, getCode } from './trip'

export interface Kept {
  program: number
  code: string
}
export interface Slip {
  code: string
  trip: CodeInfo
}
const SLIPS = 'chanjosure-slips'
const PAYER = 'chanjosure-family'

function kept(): Kept[] {
  try {
    return JSON.parse(localStorage.getItem(SLIPS) ?? '[]')
  } catch {
    return []
  }
}
const keep = (all: Kept[]) => {
  try {
    localStorage.setItem(SLIPS, JSON.stringify(all))
  } catch {
    // Private mode: the family still has the code on screen, to write down.
  }
}

/** Pays the network fee for a family. It has no role, so there is nothing to protect. */
export async function familyKey(): Promise<Keypair> {
  let secret: string | null = null
  try {
    secret = localStorage.getItem(PAYER)
  } catch {
    // Private mode.
  }
  if (secret) return Keypair.fromSecret(secret)
  const key = await createFunded()
  try {
    localStorage.setItem(PAYER, key.secret())
  } catch {
    // Private mode.
  }
  return key
}

const FINAL = ['Vaccinated', 'Paid', 'Expired']

/** The slips taken on this phone for one program, newest first. */
export function useSlips(program: number) {
  const [codes, setCodes] = useState(() => kept().filter((k) => k.program === program).map((k) => k.code))
  const [trips, setTrips] = useState<Record<string, CodeInfo>>({})

  const refresh = useCallback(async () => {
    const open = codes.filter((code) => !FINAL.includes(trips[code]?.state))
    const found = await Promise.all(open.map(async (code) => [code, await getCode(program, code).catch(() => undefined)] as const))
    const news = found.filter(([code, trip]) => trip && trip.state !== trips[code]?.state)
    if (news.length) setTrips((old) => ({ ...old, ...Object.fromEntries(news) }) as Record<string, CodeInfo>)
  }, [codes, trips, program])

  useEffect(() => {
    void refresh()
    const timer = setInterval(() => !document.hidden && void refresh(), 6000)
    return () => clearInterval(timer)
  }, [refresh])

  return {
    slips: codes.flatMap((code): Slip[] => (trips[code] ? [{ code, trip: trips[code] }] : [])).toReversed(),
    /** Kept before sending, so a lost connection never loses a code. */
    add(code: string) {
      keep([...kept(), { program, code }])
      setCodes((all) => [...all, code])
    },
    refresh,
  }
}
