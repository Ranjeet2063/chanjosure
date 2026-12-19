import type { Keypair } from '@stellar/stellar-sdk'
import { useState } from 'react'
import { type Label, say, useTexts } from '../i18n'
import { createFunded } from '../lib/accounts'
import { attempt } from '../lib/attempt'
import { REFUND } from '../lib/config'
import type { ProgramState, Role } from '../lib/registry'
import { getProgram, trip } from '../lib/trip'
import { type Account, forgetAccount, goodPin, keepAccount, seal } from '../lib/vault'
import Alert from '../ui/Alert'
import Choice from '../ui/Choice'
import Field, { Pin } from '../ui/Field'
import Page, { onBlue } from '../ui/Page'
import PickProgram from './PickProgram'

const DAILY_CAP = 20
const FUND = 50
const NEW = 'new'

interface Props {
  /** The program people join. A donor opens a new one. */
  state?: ProgramState
  first?: Role
  /** Why the program could not be read. */
  error?: unknown
  onProgram(id: number): void
  onDone(account: Account, key: Keypair): void
  onBack(): void
}

export default function Register({ state, first, error: unreadable, onProgram, onDone, onBack }: Props) {
  const t = useTexts()
  const [role, setRole] = useState<Role | undefined>(first)
  const [name, setName] = useState('')
  const [town, setTown] = useState('')
  const [clinic, setClinic] = useState('')
  const [pin, setPin] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState<Label>()
  const [error, setError] = useState<unknown>()

  const clinics = (state?.centers ?? []).filter((c) => c.access === 'Active')
  const placed = role === 'Manager' || role === 'Clerk'
  const founding = role === 'Manager' && clinic === NEW
  const named = role === 'Funder' || role === 'Agent' || founding
  const ready = (!placed || clinic) && (!named || name.trim()) && (!founding || town.trim()) && goodPin(pin) && pin === again

  const openProgram = async (account: (program: number, programName: string) => Account, key: Keypair) => {
    const me = await trip(key)
    setBusy(['program'])
    const { value: id } = await me.createProgram(name.trim(), REFUND, DAILY_CAP)
    const mine = account(id, name.trim())
    keepAccount(mine)
    setBusy(['filled', FUND])
    // Without this money the program still opens: the donor can add it later.
    await me.fund(id, FUND).catch(() => {})
    return mine
  }

  const join = async (account: (program: number, programName: string) => Account, key: Keypair, program: ProgramState) => {
    const me = await trip(key)
    const mine = account(program.id, program.name)
    // Kept before sending, so a lost connection never loses an accepted request.
    keepAccount(mine)
    setBusy(['member', mine.role as 'Agent', 'Pending'])
    const run = () => {
      if (mine.role === 'Agent') return me.registerAgent(program.id, name.trim())
      if (founding) return me.registerCenter(program.id, name.trim(), town.trim())
      return me.joinCenter(program.id, Number(clinic), mine.role as 'Manager' | 'Clerk')
    }
    const landed = async () => (await getProgram(program.id)).members.some((m) => m.address === mine.address)
    try {
      await attempt(run, landed, () => {})
    } catch (e) {
      if (!(e instanceof Error && e.message === 'Unknown outcome')) forgetAccount(mine.address)
      throw e
    }
    return mine
  }

  const send = async () => {
    if (!role || !ready || busy) return
    setError(undefined)
    setBusy(['account'])
    try {
      const key = await createFunded()
      const box = await seal(key.secret(), pin)
      const account = (program: number, programName: string): Account => ({ address: key.publicKey(), program, programName, role, box })
      onDone(role === 'Funder' ? await openProgram(account, key) : await join(account, key, state!), key)
    } catch (e) {
      setError(e)
      setBusy(undefined)
    }
  }

  const back = (
    <button type="button" className={`${onBlue} disabled:opacity-50`} disabled={Boolean(busy)} onClick={onBack}>
      {t.back}
    </button>
  )
  return (
    <Page title={t.register.title} note={role !== 'Funder' && state ? t.program.named(state.name, state.id) : undefined} aside={back}>
      <form
        className="max-w-xl space-y-8"
        onSubmit={(e) => {
          e.preventDefault()
          void send()
        }}
      >
        <fieldset disabled={Boolean(busy)}>
          <legend className="text-2xl font-bold">{t.register.who}</legend>
          <div className="mt-3 grid gap-3">
            {(['Manager', 'Clerk', 'Agent', 'Funder'] as const).map((id) => (
              <Choice
                key={id}
                group="role"
                name={t.roles[id].name}
                note={t.roles[id].duty}
                checked={role === id}
                onChoose={() => {
                  setRole(id)
                  setClinic('')
                }}
              />
            ))}
          </div>
        </fieldset>

        {role && role !== 'Funder' && !state && <PickProgram error={unreadable} onPick={onProgram} />}

        {role && (role === 'Funder' || state) && (
          <fieldset disabled={Boolean(busy)} className="space-y-6">
            {placed && (
              <label className="block font-bold">
                {t.register.clinic}
                <select value={clinic} onChange={(e) => setClinic(e.target.value)} className="mt-1 block h-13 w-full rounded-md border-2 border-slate bg-white px-2 text-lg font-normal">
                  <option value="">{t.register.pick}</option>
                  {clinics.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}, {c.town}
                    </option>
                  ))}
                  {role === 'Manager' && <option value={NEW}>{t.register.newClinic}</option>}
                </select>
                {role === 'Clerk' && !clinics.length && <span className="mt-1 block font-semibold text-gone">{t.register.noClinic}</span>}
              </label>
            )}
            {named && (
              <Field
                label={role === 'Funder' ? t.register.programName : role === 'Agent' ? t.register.agentName : t.register.clinicName}
                note={t.register.publicName}
                value={name}
                maxLength={50}
                onChange={(e) => setName(e.target.value)}
              />
            )}
            {founding && <Field label={t.register.town} value={town} maxLength={50} onChange={(e) => setTown(e.target.value)} />}
            <Pin label={t.register.pin} note={t.register.pinNote} value={pin} autoComplete="new-password" onChange={(e) => setPin(e.target.value)} />
            {pin.length === 6 && !goodPin(pin) && <p className="font-semibold text-gone">{t.register.weak}</p>}
            <Pin label={t.register.again} value={again} autoComplete="new-password" onChange={(e) => setAgain(e.target.value)} />
            {again.length === 6 && again !== pin && <p className="font-semibold text-gone">{t.register.different}</p>}
            <Alert error={error} />
            <button type="submit" className="btn btn-main text-lg" disabled={!ready}>
              {role === 'Funder' ? t.register.open : t.register.send}
            </button>
            <p role="status" className="text-slate">
              {busy ? <b className="text-navy">{say(busy, t)}…</b> : t.register.time}
            </p>
          </fieldset>
        )}
      </form>
    </Page>
  )
}
