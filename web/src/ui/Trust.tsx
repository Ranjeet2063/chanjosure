import type { ReactNode } from 'react'
import { useTexts } from '../i18n'
import { type Access, checkCode } from '../lib/registry'

interface RequestProps {
  who: string
  what: string
  address: string
  note?: string
  busy: boolean
  decide(active: boolean): void
}

/** Someone waiting at the door. The check code is compared aloud before saying yes. */
export function Request({ who, what, address, note, busy, decide }: RequestProps) {
  const t = useTexts()
  return (
    <li className="rounded-md bg-ice px-4 py-4">
      <p className="text-lg leading-tight font-bold">{who}</p>
      <p>{what}</p>
      <p className="mt-2">
        {t.trust.code}
        <b className="ml-2 inline-block bg-card px-2 font-code text-2xl whitespace-nowrap">{checkCode(address)}</b>
      </p>
      {note && <p className="mt-2 font-semibold text-gone">{note}</p>}
      <p className="mt-3 flex flex-wrap gap-3">
        <button type="button" className="btn btn-main" aria-label={t.trust.approveWho(who)} disabled={busy} onClick={() => decide(true)}>
          {t.trust.approve}
        </button>
        <button type="button" className="btn" aria-label={t.trust.refuseWho(who)} disabled={busy} onClick={() => decide(false)}>
          {t.trust.refuse}
        </button>
      </p>
    </li>
  )
}

export function Requests({ children, count }: { children: ReactNode; count: number }) {
  const t = useTexts()
  return (
    <section>
      <h2 className="text-2xl font-bold">{t.trust.requests}</h2>
      {count ? (
        <>
          <p className="mt-1 max-w-prose text-slate">{t.trust.compare}</p>
          <ul className="mt-4 grid max-w-2xl gap-3">{children}</ul>
        </>
      ) : (
        <p className="mt-1 text-slate">{t.trust.none}</p>
      )}
    </section>
  )
}

interface MemberProps {
  name: string
  access: Access
  busy: boolean
  set(active: boolean): void
  children?: ReactNode
}

/** Someone already accepted once, who can be suspended or approved again. */
export function Accepted({ name, access, busy, set, children }: MemberProps) {
  const t = useTexts()
  const active = access === 'Active'
  return (
    <li className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 py-4">
      <div className="min-w-0 flex-[1_1_16rem]">
        <p className="text-lg leading-tight font-bold">{name}</p>
        <p className={`font-bold ${active ? 'text-there' : 'text-gone'}`}>{t.trust.access[access]}</p>
        {children}
      </div>
      <button type="button" className="btn" aria-label={active ? t.trust.suspendWho(name) : t.trust.restoreWho(name)} disabled={busy} onClick={() => set(!active)}>
        {active ? t.trust.suspend : t.trust.restore}
      </button>
    </li>
  )
}
