import { useState } from 'react'
import { useTexts } from '../i18n'
import Alert from '../ui/Alert'
import Field from '../ui/Field'

/** For people who came without the link of their program. */
export default function PickProgram({ error, onPick }: { error?: unknown; onPick(id: number): void }) {
  const t = useTexts()
  const [value, setValue] = useState('')
  const id = Number(value)
  const valid = Number.isInteger(id) && id > 0
  // Not a form of its own: the registration page already is one.
  return (
    <section className="max-w-md space-y-3">
      <h2 className="text-2xl font-bold">{t.program.title}</h2>
      <p className="text-slate">{t.program.intro}</p>
      <Field
        label={t.program.label}
        inputMode="numeric"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return
          e.preventDefault()
          if (valid) onPick(id)
        }}
      />
      <Alert error={error} />
      <button type="button" className="btn" disabled={!valid} onClick={() => onPick(id)}>
        {t.program.open}
      </button>
    </section>
  )
}
