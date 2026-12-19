import type { ReactNode } from 'react'

interface Props {
  name: string
  checked: boolean
  onChange(checked: boolean): void
  disabled?: boolean
  /** Read aloud in place of the visible text. */
  label?: string
  children?: ReactNode
}

/** One vaccine to tick, as tall as a thumb. */
export default function Check({ name, checked, onChange, disabled, label, children }: Props) {
  return (
    <label className="flex min-h-13 cursor-pointer items-center gap-3 py-2">
      <input
        type="checkbox"
        aria-label={label}
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="size-6 shrink-0 accent-box"
      />
      <span>
        <span className="block leading-tight font-bold">{name}</span>
        {children}
      </span>
    </label>
  )
}
