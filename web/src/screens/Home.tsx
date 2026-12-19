import { useEffect, useState } from 'react'
import type { Slip as SlipData } from '../lib/demo'
import Slip from '../ui/Slip'

/** One wasted trip, told by the slip itself. */
const STORY: SlipData['state'][] = ['Reserved', 'Claimable', 'Paid']

function StorySlip() {
  const [at, setAt] = useState(0)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setAt(STORY.length - 1)
      return
    }
    if (at === STORY.length - 1) return
    const timer = setTimeout(() => setAt(at + 1), 1800)
    return () => clearTimeout(timer)
  }, [at])
  return <Slip slip={{ code: '7K3QX-9MZ4T', vaccine: 'bcg', state: STORY[at] }} />
}

const STEPS = [
  ['The clinic promises', 'On vaccination days, the clinic’s clerk taps which vaccines are there. After 24 hours without news, the promise lapses.'],
  ['The caregiver checks', 'Before paying for transport, she sees what is available and takes a free code. No name, no phone number, no app.'],
  ['The trip is settled', 'Child vaccinated: nothing is paid. No vaccine: the refund opens and everyone sees since when the vaccine is missing.'],
  ['An agent pays her back', 'She shows the code to a mobile money agent and gets her fare back. The fund repays the agent in seconds.'],
]

export default function Home({ onStart, error }: { onStart(): void; error?: string }) {
  return (
    <main>
      <div className="bg-box text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-14 md:grid-cols-[1.25fr_1fr] md:py-24 lg:gap-20">
          <div>
            <h1 className="text-[2.5rem] leading-[1.08] font-extrabold tracking-tight text-balance md:text-6xl">
              Know the vaccine is there before you travel.
            </h1>
            <p className="mt-5 max-w-[34rem] text-xl leading-relaxed">
              If the clinic’s promise turns out wrong, your transport is paid back.
            </p>
            <button type="button" onClick={onStart} className="mt-8 min-h-14 rounded-md bg-card px-7 text-xl font-bold text-navy hover:bg-white">
              Try the demo
            </button>
            <p className="mt-3 max-w-prose">About 3 minutes. Nothing to install, test money only.</p>
            {error && (
              <p role="alert" className="mt-4 max-w-prose rounded-md bg-white px-4 py-3 font-semibold text-gone">
                {error}
              </p>
            )}
          </div>
          <div className="w-full max-w-sm justify-self-center text-navy md:rotate-2">
            <StorySlip />
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-5 py-14 md:py-20">
        <h2 className="text-3xl font-bold">One trip, from promise to refund</h2>
        <ol className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(([title, text], i) => (
            <li key={title}>
              <p className="text-xl font-bold">
                {i + 1}. {title}
              </p>
              <p className="mt-2">{text}</p>
            </li>
          ))}
        </ol>
      </div>

      <div className="bg-ice">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:grid-cols-[1.25fr_1fr] md:py-20 lg:gap-20">
          <figure>
            <blockquote className="text-[1.75rem] leading-snug font-bold text-balance md:text-4xl">
              “We often make the trip and they make us wait a long time in line. When our turn comes, they tell us there is no
              vaccine.”
            </blockquote>
            <figcaption className="mt-4 text-slate">A mother and farmer near Bukavu, DR Congo. Translated from French.</figcaption>
          </figure>
          <div>
            <h2 className="text-2xl font-bold">What we heard on 18 December 2026</h2>
            <p className="mt-3 max-w-prose">We asked three health workers and three mothers, in three neighbourhoods.</p>
            <ul className="mt-3 max-w-prose list-disc space-y-2 pl-5 marker:text-box">
              <li>All three clinics had run out of BCG this month.</li>
              <li>All three mothers had already gone home without a vaccine, one of them three times.</li>
              <li>The two who paid for transport spent 2,000 Congolese francs on the return trip.</li>
              <li>No mother had a reliable way to know before leaving.</li>
            </ul>
            <p className="mt-3 max-w-prose text-slate">Six interviews are clues, not statistics.</p>
          </div>
        </div>
      </div>

      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:grid-cols-2 md:py-20 lg:gap-20">
        <div>
          <h2 className="text-3xl font-bold">A wider survey agrees</h2>
          <p className="mt-4 max-w-prose">
            In the Nyantende health zone, a survey covered 423 children. A vaccine stockout was the most cited reason for missing
            vaccination, ahead of forgetting and lack of money.
          </p>
          <p className="mt-3 text-slate">Mahuno Masheka Victor, Université Officielle de Bukavu, 2026.</p>
        </div>
        <div>
          <h2 className="text-3xl font-bold">Why Stellar</h2>
          <p className="mt-4 max-w-prose">
            One mother’s only worry was not getting her money. Here it is locked before she leaves home, and nobody can quietly
            cancel it. Small refunds cost almost nothing to send, and any donor can check every payment.
          </p>
        </div>
      </div>
    </main>
  )
}
