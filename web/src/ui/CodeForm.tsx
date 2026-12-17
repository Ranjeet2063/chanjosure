import { type ReactNode, useId, useState } from 'react'
import { formatCode } from '../lib/code'
import type { Slip } from '../lib/demo'
import { errorMessage } from '../lib/errors'

interface Props {
  /** Slips a caregiver could hand over at this desk. */
  offered: Slip[]
  children: (withCode: (run: (code: string) => void) => () => void) => ReactNode
}

/** Where a worker types the code read on a paper slip. */
export default function CodeForm({ offered, children }: Props) {
  const id = useId()
  const [input, setInput] = useState('')
  const [error, setError] = useState('')

  const withCode = (run: (code: string) => void) => () => {
    try {
      const code = formatCode(input)
      setError('')
      setInput('')
      run(code)
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  return (
    <div>
      <label htmlFor={id} className="font-bold">
        Code on the slip
      </label>
      <input
        id={id}
        value={input}
        onChange={(e) => setInput(e.target.value)}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        aria-invalid={Boolean(error)}
        className="mt-1 block h-14 w-full max-w-sm rounded-md border-2 border-slate px-3 font-code text-2xl uppercase"
      />
      {error && (
        <p role="alert" className="mt-2 font-semibold text-gone">
          {error}
        </p>
      )}
      {offered.length > 0 && (
        <p className="mt-3 flex flex-wrap items-center gap-2">
          A caregiver hands you a slip:
          {offered.map((s) => (
            <button key={s.code} type="button" onClick={() => setInput(s.code)} className="min-h-11 bg-card px-3 font-code font-bold">
              Use {s.code}
            </button>
          ))}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-3">{children(withCode)}</div>
    </div>
  )
}
