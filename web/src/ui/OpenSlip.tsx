import { type ReactNode, useId, useState } from 'react'
import { useTexts } from '../i18n'
import { formatCode } from '../lib/code'
import type { ScreenProps, Trip } from '../lib/demo'
import { errorMessage } from '../lib/errors'
import type { CodeState } from '../lib/trip'
import { codeHash } from '../lib/trip'
import Slip from './Slip'

interface Props extends Pick<ScreenProps, 'data' | 'slips'> {
  /** The only state this desk can settle. */
  ready: CodeState
  children(code: string, trip: Trip): ReactNode
}

/** A desk types the code read on paper and sees what the slip promises. */
export default function OpenSlip({ data, slips, ready, children }: Props) {
  const t = useTexts()
  const id = useId()
  const [input, setInput] = useState('')
  const [opened, setOpened] = useState<{ code: string; hash: string }>()
  const [error, setError] = useState<unknown>()

  const open = async (typed: string) => {
    setOpened(undefined)
    setError(undefined)
    try {
      const code = formatCode(typed)
      const hash = await codeHash(code)
      if (!data.trips.some((trip) => trip.hash === hash)) throw new Error('Error(Contract, #1)')
      setOpened({ code, hash })
    } catch (e) {
      setError(e)
    }
  }

  const trip = opened && data.trips.find((one) => one.hash === opened.hash)
  // A one-phone demo can hand over its own slips.
  const offered = slips.filter((s) => s.trip.state === ready && s.trip.hash !== opened?.hash)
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
        <div className="mt-1 flex max-w-md flex-wrap gap-3">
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
          <button type="submit" className="btn">
            {t.form.open}
          </button>
        </div>
      </form>
      {Boolean(error) && (
        <p role="alert" className="mt-2 font-semibold text-gone">
          {errorMessage(error, t)}
        </p>
      )}
      {offered.length > 0 && (
        <p className="mt-3 flex flex-wrap items-center gap-2">
          {t.form.handed}
          {offered.map(({ code }) => (
            <button
              key={code}
              type="button"
              onClick={() => {
                setInput(code)
                void open(code)
              }}
              className="min-h-11 bg-card px-3 font-code font-bold"
            >
              {t.form.use(code)}
            </button>
          ))}
        </p>
      )}
      {opened && trip && (
        <div className="mt-5 max-w-sm">
          <Slip slip={{ trip }} />
          {trip.state === ready ? (
            <div className="mt-4">{children(opened.code, trip)}</div>
          ) : (
            <p className="mt-3 font-semibold">{t.form.not[trip.state]}</p>
          )}
        </div>
      )}
    </div>
  )
}
