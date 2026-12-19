import { createFunded } from './accounts'
import { DEFAULT_OFFERED } from './vaccines'
import { trip, type TripClient } from './trip'

export interface Trial {
  Manager: string
  Clerk: string
  Agent: string
}
const STORE = 'chanjosure-trial-members'

export function savedTrial(program: number): Trial | undefined {
  try {
    return JSON.parse(localStorage.getItem(`${STORE}-${program}`) ?? 'null') ?? undefined
  } catch {
    return undefined
  }
}

/**
 * Three fictional members, each through the same approvals as a real one, so a
 * person alone can try every role inside a program they opened.
 */
export async function createTrial(donor: TripClient, program: number, names: { clinic: string; town: string; agent: string }): Promise<Trial> {
  const keys = await Promise.all([createFunded(), createFunded(), createFunded()])
  const [manager, clerk, agent] = await Promise.all(keys.map(trip))
  const [{ value: center }] = await Promise.all([
    manager.registerCenter(program, names.clinic, names.town),
    agent.registerAgent(program, names.agent),
  ])
  await donor.setCenter(program, center, true)
  await Promise.all([
    donor.setMember(program, keys[2].publicKey(), true),
    manager.setOffered(program, DEFAULT_OFFERED),
    clerk.joinCenter(program, center, 'Clerk'),
  ])
  await manager.setMember(program, keys[1].publicKey(), true)
  const [Manager, Clerk, Agent] = keys.map((k) => k.secret())
  const trial = { Manager, Clerk, Agent }
  localStorage.setItem(`${STORE}-${program}`, JSON.stringify(trial))
  return trial
}
