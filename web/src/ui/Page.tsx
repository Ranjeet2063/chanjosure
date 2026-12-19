import type { ReactNode } from 'react'

/** The blue band that tells people where they are, then the page. */
export default function Page({ title, note, aside, children }: { title: string; note?: ReactNode; aside?: ReactNode; children: ReactNode }) {
  return (
    <main>
      <div className="bg-box text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-5 py-6">
          <div className="min-w-0">
            <h1 className="text-3xl leading-tight font-extrabold text-balance">{title}</h1>
            {note && <p className="mt-1 text-lg">{note}</p>}
          </div>
          {aside}
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-5 py-8">{children}</div>
    </main>
  )
}

/** A quiet button for the blue band. */
export const onBlue = 'min-h-11 rounded-md border-2 border-white px-4 font-bold text-white hover:bg-white hover:text-box'
