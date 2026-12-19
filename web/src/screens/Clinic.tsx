import { useId, useState } from 'react'
import { useTexts, vaccineName } from '../i18n'
import { expected } from '../lib/history'
import { type Center, checkCode, type Member } from '../lib/registry'
import { type CodeInfo, getCode, getProgram } from '../lib/trip'
import { CAMPAIGNS, DEFAULT_OFFERED, ROUTINE, vaccineId } from '../lib/vaccines'
import Check from '../ui/Check'
import OpenSlip from '../ui/OpenSlip'
import StockTag from '../ui/StockTag'
import { Accepted, Request, Requests } from '../ui/Trust'
import type { SpaceProps } from './Space'

const toggle = (list: string[], id: string, on: boolean) => (on ? [...list, id] : list.filter((v) => v !== id))
const centerNow = async (program: number, id: number) => (await getProgram(program)).centers.find((c) => c.id === id)

type DeskProps = SpaceProps & { clinic: Center; open: boolean }

/** The day's list: one tick per vaccine, one announcement for all. */
function Today({ state, clinic, client, sending, open }: DeskProps) {
  const t = useTexts()
  const off = Boolean(sending.busy) || !open
  // Only what the clerk changed; the rest follows the last announcement.
  const [changed, setChanged] = useState<Record<string, boolean>>({})
  const there = (v: string) => changed[v] ?? clinic.stock[v]?.state !== 'Absent'

  const announce = async () => {
    const here = clinic.offered.filter(there)
    const gone = clinic.offered.filter((v) => !there(v))
    const before = clinic.stock
    const landed = async () => {
      const stock = (await centerNow(state.id, clinic.id))?.stock ?? {}
      return here.every((v) => stock[v]?.state === 'Available' && stock[v].since !== before[v]?.since) && gone.every((v) => stock[v]?.state === 'Absent')
    }
    if (await sending.act(['announced', here, gone], async () => (await client()).announce(state.id, here, gone), landed)) setChanged({})
  }
  return (
    <section>
      <h2 className="text-2xl font-bold">{t.health.title}</h2>
      <p className="mt-1 max-w-prose text-slate">{t.health.intro}</p>
      {!clinic.offered.length && <p className="mt-2 font-semibold">{t.health.noList}</p>}
      <ul className="mt-4 grid max-w-2xl border-t border-ice sm:grid-cols-2 sm:gap-x-8">
        {clinic.offered.map((v) => (
          <li key={v} className="border-b border-ice">
            <Check
              name={vaccineName(v, t)}
              label={t.health.isThere(vaccineName(v, t))}
              checked={there(v)}
              disabled={off}
              onChange={(on) => setChanged({ ...changed, [v]: on })}
            >
              <StockTag stock={clinic.stock[v]} />
            </Check>
          </li>
        ))}
      </ul>
      <button type="button" className="btn btn-main mt-4" disabled={off || !clinic.offered.length} onClick={() => void announce()}>
        {t.health.announce}
      </button>
    </section>
  )
}

function Settle({ state, client, sending, code, trip, done }: SpaceProps & { code: string; trip: CodeInfo; done(): void }) {
  const t = useTexts()
  const busy = Boolean(sending.busy)
  const [missing, setMissing] = useState<string[]>([])
  const settled = async () => (await getCode(state.id, code)).state !== 'Reserved'
  const vaccinated = async () => {
    if (await sending.act(['vaccinated'], async () => (await client()).markVaccinated(state.id, code), settled)) done()
  }
  const wasted = async () => {
    if (await sending.act(['noVaccine', missing], async () => (await client()).markWastedTrip(state.id, code, missing), settled)) done()
  }
  return (
    <>
      <button type="button" className="btn btn-main" disabled={busy || missing.length > 0} onClick={() => void vaccinated()}>
        {t.health.vaccinated}
      </button>
      <fieldset className="mt-5">
        <legend className="font-bold">{t.health.missingTitle}</legend>
        {trip.vaccines.map((v) => (
          <Check
            key={v}
            name={vaccineName(v, t)}
            label={t.health.isMissing(vaccineName(v, t))}
            checked={missing.includes(v)}
            disabled={busy}
            onChange={(on) => setMissing(toggle(missing, v, on))}
          />
        ))}
      </fieldset>
      <button type="button" className="btn mt-2" disabled={busy || !missing.length} onClick={() => void wasted()}>
        {t.health.openRefund}
      </button>
      <p className="mt-3 text-slate">{t.health.note}</p>
    </>
  )
}

/** Which vaccines this clinic gives. Provinces do not all have the same ones. */
function Area({ state, clinic, client, sending, open }: DeskProps) {
  const t = useTexts()
  const id = useId()
  const [draft, setDraft] = useState<string[]>()
  const [other, setOther] = useState('')
  // A new clinic starts from the national schedule, to correct rather than to type.
  const fresh = !clinic.offered.length
  const list = draft ?? (fresh ? DEFAULT_OFFERED : clinic.offered)
  const extra = [...new Set([...CAMPAIGNS, ...clinic.offered, ...list])].filter((v) => !ROUTINE.includes(v))
  const off = Boolean(sending.busy) || !open

  const save = async () => {
    const landed = async () => {
      const now = (await centerNow(state.id, clinic.id))?.offered ?? []
      return now.length === list.length && list.every((v) => now.includes(v))
    }
    if (await sending.act(['offered', list.length], async () => (await client()).setOffered(state.id, list), landed)) setDraft(undefined)
  }
  const group = (title: string, ids: string[]) => (
    <fieldset className="mt-5">
      <legend className="text-lg font-bold">{title}</legend>
      <div className="grid max-w-2xl sm:grid-cols-2 sm:gap-x-8">
        {ids.map((v) => (
          <Check key={v} name={vaccineName(v, t)} checked={list.includes(v)} disabled={off} onChange={(on) => setDraft(toggle(list, v, on))} />
        ))}
      </div>
    </fieldset>
  )
  return (
    <section>
      <h2 className="text-2xl font-bold">{t.health.areaTitle}</h2>
      <p className="mt-1 max-w-prose text-slate">{t.health.areaIntro}</p>
      {group(t.health.routine, ROUTINE)}
      {group(t.health.campaigns, extra)}
      <form
        className="mt-3 flex max-w-md flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          const added = vaccineId(other)
          if (added) setDraft([...new Set([...list, added])])
          setOther('')
        }}
      >
        <label htmlFor={id} className="flex-[1_1_13rem] font-bold">
          {t.health.other}
          <input id={id} value={other} maxLength={40} disabled={off} onChange={(e) => setOther(e.target.value)} className="mt-1 block h-12 w-full rounded-md border-2 border-slate px-3 font-normal" />
        </label>
        <button type="submit" className="btn min-h-12" disabled={off || !vaccineId(other)}>
          {t.health.add}
        </button>
      </form>
      <button type="button" className="btn btn-main mt-5" disabled={off || (!draft && !fresh) || !list.length} onClick={() => void save()}>
        {t.health.save}
      </button>
    </section>
  )
}

/** Who works here. Only the clinic's own manager decides. */
function Team({ state, clinic, client, sending }: DeskProps) {
  const t = useTexts()
  const busy = Boolean(sending.busy)
  const team = state.members.filter((m) => m.role === 'Clerk' && m.center === clinic.id)
  const waiting = team.filter((m) => m.access === 'Pending')
  const accepted = team.filter((m) => m.access !== 'Pending')
  const name = (m: Member) => `${t.roles.Clerk.name} ${checkCode(m.address)}`

  const decide = (m: Member, active: boolean) => {
    const next = active ? 'Active' : m.access === 'Pending' ? 'Refused' : 'Suspended'
    const landed = async () => {
      const now = (await getProgram(state.id)).members.find((x) => x.address === m.address)?.access
      return active ? now === 'Active' : now !== m.access
    }
    void sending.act(['member', 'Clerk', next], async () => (await client()).setMember(state.id, m.address, active), landed)
  }
  return (
    <>
      <Requests count={waiting.length}>
        {waiting.map((m) => (
          <Request key={m.address} who={name(m)} what={clinic.name} address={m.address} busy={busy} decide={(yes) => decide(m, yes)} />
        ))}
      </Requests>
      <section>
        <h2 className="text-2xl font-bold">{t.health.team}</h2>
        {!accepted.length && <p className="mt-1 text-slate">{t.health.noTeam}</p>}
        <ul className="mt-2 max-w-2xl divide-y divide-ice">
          {accepted.map((m) => (
            <Accepted key={m.address} name={name(m)} access={m.access} busy={busy} set={(yes) => decide(m, yes)} />
          ))}
        </ul>
        <p className="mt-2 max-w-prose text-slate">{t.health.teamNote}</p>
      </section>
    </>
  )
}

/** The desk of one clinic. Its manager also has the team and the area list. */
export default function Clinic({ manages, ...space }: SpaceProps & { clinic: Center; manages: boolean }) {
  const { state, events, clinic } = space
  const t = useTexts()
  const coming = expected(events, clinic.id, Date.now())
  const props: DeskProps = { ...space, open: clinic.access === 'Active' }
  const arrival = (
    <section key="arrival">
      <h2 className="text-2xl font-bold">{t.health.arrival}</h2>
      <p className="mt-1 mb-4 font-semibold">{coming.trips ? t.health.expected(coming.trips, coming.children) : t.health.nobody}</p>
      <OpenSlip program={state.id} centers={state.centers} only={clinic.id} ready="Reserved">
        {(code, trip, done) => <Settle key={code} {...space} code={code} trip={trip} done={done} />}
      </OpenSlip>
    </section>
  )
  const today = <Today key="today" {...props} />
  return (
    <div className="space-y-12">
      {!props.open && <p className="max-w-prose font-semibold text-gone">{t.health.suspended}</p>}
      {manages && !clinic.offered.length && <Area {...props} />}
      {/* A person at the desk comes before the daily list. */}
      {coming.trips ? [arrival, today] : [today, arrival]}
      {manages && props.open && <Team {...props} />}
      {manages && clinic.offered.length > 0 && <Area {...props} />}
    </div>
  )
}
