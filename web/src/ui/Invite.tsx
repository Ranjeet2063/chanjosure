import { useState } from 'react'
import { useTexts } from '../i18n'
import type { Role } from '../lib/accounts'

/** Brings another phone into the same demo, one role at a time. */
export default function Invite({ roles, invite }: { roles: Role[]; invite(role: Role): string }) {
  const t = useTexts()
  const [note, setNote] = useState<{ copied: boolean; link: string }>()

  const send = async (role: Role) => {
    const link = invite(role)
    const text = t.invite.message(t.roles[role].name)
    setNote(undefined)
    try {
      if (navigator.share) return await navigator.share({ text, url: link })
      await navigator.clipboard.writeText(`${text} ${link}`)
      setNote({ copied: true, link })
    } catch (e) {
      // Closing the share sheet is a choice, not a failure.
      if (!(e instanceof Error && e.name === 'AbortError')) setNote({ copied: false, link })
    }
  }

  return (
    <div>
      <h2 className="text-xl font-bold">{t.invite.title}</h2>
      <p className="mt-1 text-slate">{t.invite.note}</p>
      <div className="mt-3 flex flex-col items-start gap-2">
        {roles.map((role) => (
          <button key={role} type="button" className="btn text-left" onClick={() => void send(role)}>
            {t.invite.send(t.roles[role].name)}
          </button>
        ))}
      </div>
      <div role="status">
        {note && (
          <p className="mt-3 font-semibold">
            {note.copied ? t.invite.copied : t.invite.copy}
            {!note.copied && <span className="block font-code text-sm font-normal break-all select-all">{note.link}</span>}
          </p>
        )}
      </div>
      <p className="mt-2 text-slate">{t.invite.warning}</p>
    </div>
  )
}
