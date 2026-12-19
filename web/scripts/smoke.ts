/** Plays the whole story on the real test network: `npm run smoke`. */
import assert from 'node:assert/strict'
import { createDemoAccounts } from '../src/lib/accounts'
import { newCode } from '../src/lib/code'
import { contractErrorCode } from '../src/lib/errors'
import { type Done, explorerUrl, fromStroops, getCode, getFunds, getRecord, getStock, trip } from '../src/lib/trip'

const step = async <T>(label: string, run: Promise<Done<T>>): Promise<T> => {
  const { value, txHash } = await run
  console.log(`${label}\n  ${explorerUrl(txHash)}`)
  return value
}
const refused = async (code: number, run: Promise<unknown>) =>
  assert.equal(contractErrorCode(await run.then(() => new Error('accepted'), (e) => e)), code)

const accounts = await createDemoAccounts()
const center = accounts.center.publicKey()
const [funder, clinic, agent, parent] = await Promise.all([
  trip(accounts.funder), trip(accounts.center), trip(accounts.agent), trip(accounts.parent),
])

const program = await step('Program opened: 10 test XLM per wasted trip', funder.createProgram(10, 5))
await step('Clinic approved', funder.addCenter(program, center, 'Demo clinic'))
await step('Mobile money agent approved', funder.addAgent(program, accounts.agent.publicKey()))
await step('Fund filled with 100 test XLM', funder.fund(program, 100))
assert.equal((await getStock(program, center, 'bcg')).state, 'Unconfirmed')
const a = newCode()
const b = newCode()
await refused(4, parent.takeCode(program, center, 'bcg', a))

await step('Clinic announces BCG', clinic.confirm(program, 'bcg', true))
assert.equal((await getStock(program, center, 'bcg')).state, 'Available')
await step('Caregiver A takes a code', parent.takeCode(program, center, 'bcg', a))
await step('Caregiver B takes a code', parent.takeCode(program, center, 'bcg', b))
assert.deepEqual(await getFunds(program), { balance: 100, reserved: 20 })

await step('A: child vaccinated, nothing to pay', clinic.markVaccinated(program, a))
await step('B: no vaccine, refund opens', clinic.markWastedTrip(program, b))
assert.equal((await getStock(program, center, 'bcg')).state, 'Absent')
const since = (await getStock(program, center, 'bcg')).since
assert.ok(Math.abs(Date.now() - since) < 120_000, 'the stockout is dated')
assert.equal((await getCode(program, b)).state, 'Claimable')
assert.equal(fromStroops(await step('Mobile money agent refunds B', agent.redeem(program, b))), 10)
await refused(8, agent.redeem(program, b))

assert.deepEqual(await getFunds(program), { balance: 90, reserved: 0 })
assert.deepEqual({ ...(await getRecord(program, center)) }, { kept: 1, broken: 1 })
console.log('\nOK: the whole story works on testnet.')
