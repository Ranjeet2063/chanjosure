import { type InputHTMLAttributes, useId } from 'react'

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  note?: string
}
export default function Field({ label, note, className = '', ...input }: Props) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="font-bold">
        {label}
      </label>
      <input id={id} aria-describedby={note && `${id}-note`} {...input} className={`mt-1 block h-13 w-full rounded-md border-2 border-slate px-3 text-lg ${className}`} />
      {note && (
        <p id={`${id}-note`} className="mt-1 text-slate">
          {note}
        </p>
      )}
    </div>
  )
}

/** Six digits, hidden while typed. */
export function Pin(props: Omit<Props, 'type'>) {
  return <Field {...props} type="password" inputMode="numeric" maxLength={6} className="max-w-48 font-code text-2xl tracking-[0.3em]" />
}
