import { say, useTexts } from '../i18n'
import type { Sending } from '../lib/useProgram'
import Alert from './Alert'

/** What is on its way, or what went wrong. */
export default function Status({ sending: { busy, checking, error } }: { sending: Sending }) {
  const t = useTexts()
  return (
    <div className="space-y-3">
      <div role="status" className="empty:hidden">
        {busy && <p className="rounded-md bg-ice px-4 py-3 font-semibold">{checking ? t.space.checking : t.space.sending(say(busy, t))}</p>}
      </div>
      <Alert error={error} />
    </div>
  )
}
