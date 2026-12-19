/** Plays the whole story on the real test network: `npm run smoke`. */
import assert from 'node:assert/strict'
import { createDemoAccounts } from '../src/lib/accounts'
import { newCode } from '../src/lib/code'
import { contractErrorCode } from '../src/lib/errors'
import { replay } from '../src/lib/replay'
import { codeHash, type Done, eventReader, explorerUrl, fromStroops, getCode, getFunds, getRecord, getStock, latestLedger, trip } from '../src/lib/trip'
import { DEFAULT_OFFERED } from '../src/lib/vaccines'

const step = async <T>(label: string, run: Promise<Done<T>>): Promise<T> => {
  const { value, txHash } = await run
  console.log(`${label}\n  ${explorerUrl(txHash)}`)
  return value
}
const refused = async (code: number, run: Promise<unknown>) =>
  assert.equal(contractErrorCode(await run.then(() => new Error('accepted'), (e) => e)), code)

const [accounts, ledger] = await Promise.all([createDemoAccounts(), latestLedger()])
const center = accounts.center.publicKey()
const agentKey = accounts.agent.publicKey()
const [funder, clinic, agent, parent] = await Promise.all([
  trip(accounts.funder), trip(accounts.center), trip(accounts.agent), trip(accounts.parent),
])

const program = await step('Program opened: 10 test XLM per wasted trip', funder.createProgram(10, 5))
await step('Clinic approved', funder.addCenter(program, center, 'Demo clinic'))
await step('Mobile money agent approved', funder.addAgent(program, agentKey))
await step('Fund filled with 100 test XLM', funder.fund(program, 100))
await step('Clinic lists the vaccines of its area', clinic.setOffered(program, DEFAULT_OFFERED))
assert.equal((await getStock(program, center, 'malaria')).state, 'NotOffered')
assert.equal((await getStock(program, center, 'bcg')).state, 'Unconfirmed')
const [a, b, c] = [newCode(), newCode(), newCode()]
await refused(4, parent.takeCode(program, center, ['bcg'], 1, a))

await step('Clinic announces the day in one transaction', clinic.announce(program, DEFAULT_OFFERED.filter((v) => v !== 'mr'), ['mr']))
await refused(12, parent.takeCode(program, center, ['bcg'], 6, a))
await step('Family A takes one slip for 3 children', parent.takeCode(program, center, ['bcg', 'opv'], 3, a))
await step('Family B takes one slip', parent.takeCode(program, center, ['bcg', 'opv'], 1, b))
assert.deepEqual(await getFunds(program), { balance: 100, reserved: 20 })

await step('Donor suspends the clinic', funder.setCenterActive(program, center, false))
await refused(2, parent.takeCode(program, center, ['bcg'], 1, c))
await step('A: everyone vaccinated, nothing to pay', clinic.markVaccinated(program, a))
await step('B: BCG is missing, refund opens', clinic.markWastedTrip(program, b, ['bcg']))
assert.equal((await getStock(program, center, 'bcg')).state, 'Absent')
assert.equal((await getCode(program, b)).state, 'Claimable')
await step('Donor suspends the agent', funder.setAgentActive(program, agentKey, false))
await refused(2, agent.redeem(program, b))
await step('Donor approves the agent again', funder.setAgentActive(program, agentKey, true))
assert.equal(fromStroops(await step('Mobile money agent refunds B, once', agent.redeem(program, b))), 10)
await refused(8, agent.redeem(program, b))
await step('Donor approves the clinic again', funder.setCenterActive(program, center, true))
await step('Donor changes the daily limit', funder.setDailyCap(program, 2))
await refused(5, parent.takeCode(program, center, ['opv'], 1, c))

// The public history tells the same thing as the contract.
const seen = replay(await eventReader(program, ledger)(), Date.now())
assert.deepEqual(seen.funds, { balance: 90, reserved: 0 })
assert.deepEqual(seen.funds, await getFunds(program))
assert.deepEqual(seen.record, { ...(await getRecord(program, center)) })
assert.deepEqual(seen.offered, DEFAULT_OFFERED)
for (const v of DEFAULT_OFFERED) assert.deepEqual(seen.stock[v], await getStock(program, center, v), v)
assert.deepEqual(seen.trips.map((t) => [t.hash, t.children, t.state]), [[await codeHash(a), 3, 'Vaccinated'], [await codeHash(b), 1, 'Paid']])
assert.equal(seen.proofs.length, 16)
assert.equal(seen.dailyCap, 2)
console.log('\nOK: the whole story works on testnet.')
