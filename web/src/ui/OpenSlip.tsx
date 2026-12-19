import { type ReactNode, useId, useState } from 'react'
import { useTexts } from '../i18n'
import { formatCode } from '../lib/code'
import type { Center } from '../lib/registry'
import { type CodeInfo, type CodeState, getCode } from '../lib/trip'
import Alert from './Alert'
import Slip from './Slip'

interface Props {
  program: number
  centers: Center[]
  /** The clinic whose slips this desk can settle. Any clinic for a pay point. */
  only?: number
  /** The only state this desk can settle. */
  ready: CodeState
  /** `done` reads the slip again once something was recorded. */
  children(code: string, trip: CodeInfo, done: () => void): ReactNode
}

/** A desk types the code read on paper and sees what the slip promises. */
export default function OpenSlip({ program, centers, only, ready, children }: Props) {
  const t = useTexts()
  const id = useId()
  const [input, setInput] = useState('')
  const [opened, setOpened] = useState<{ code: string; trip: CodeInfo }>()
  const [reading, setReading] = useState(false)
  const [error, setError] = useState<unknown>()

  const open = async (typed: string) => {
    setError(undefined)
    setReading(true)
    try {
      const code = formatCode(typed)
      setOpened({ code, trip: await getCode(program, code) })
    } catch (e) {
      setOpened(undefined)
      setError(e)
    } finally {
      setReading(false)
    }
  }

  const clinic = centers.find((c) => c.id === opened?.trip.center)
  const elsewhere = only !== undefined && opened && opened.trip.center !== only
  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void open(input)
        }}
      >
        <label htmlFor={id} className="font-bold">
          {t.form.label}
        </label>
        <div className="mt-1 mb-3 flex max-w-md flex-wrap gap-3">
          <input
            id={id}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            aria-invalid={Boolean(error)}
            className="h-13 min-w-0 flex-[1_1_13rem] rounded-md border-2 border-slate px-3 font-code text-2xl uppercase"
          />
          <button type="submit" className="btn" disabled={reading}>
            {t.form.open}
          </button>
        </div>
      </form>
      <Alert error={error} />
      {opened && elsewhere && <p className="font-semibold text-gone">{t.form.otherClinic}</p>}
      {opened && !elsewhere && (
        <div className="mt-5 max-w-sm">
          <Slip clinic={clinic?.name ?? ''} trip={opened.trip} />
          {opened.trip.state === ready ? (
            <div className="mt-4">{children(opened.code, opened.trip, () => void open(opened.code))}</div>
          ) : (
            <p className="mt-3 font-semibold">{t.form.not[opened.trip.state]}</p>
          )}
        </div>
      )}
    </div>
  )
}
