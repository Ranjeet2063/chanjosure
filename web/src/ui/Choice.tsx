interface Props {
  group: string
  name: string
  note: string
  checked: boolean
  onChoose(): void
}

/** One answer among a few, as a large target. */
export default function Choice({ group, name, note, checked, onChoose }: Props) {
  return (
    <label className="flex cursor-pointer items-center gap-3 rounded-md border-2 border-slate px-4 py-3 has-checked:border-box has-checked:bg-ice">
      <input type="radio" name={group} className="size-5 shrink-0 accent-box" checked={checked} onChange={onChoose} />
      <span>
        <span className="block leading-tight font-bold">{name}</span>
        <span className="block">{note}</span>
      </span>
    </label>
  )
}
