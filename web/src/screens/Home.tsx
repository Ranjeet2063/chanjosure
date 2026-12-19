import { useEffect, useState } from 'react'
import { useTexts } from '../i18n'
import type { Role } from '../lib/accounts'
import { ROLES, type Trip } from '../lib/demo'
import { errorMessage } from '../lib/errors'
import Slip from '../ui/Slip'

/** One wasted trip, told by the slip itself. */
const STORY: Trip['state'][] = ['Reserved', 'Claimable', 'Paid']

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
  return <Slip slip={{ code: '7K3QX-9MZ4T', trip: { vaccines: ['bcg'], children: 2, state: STORY[at] } }} />
}

export default function Home({ onStart, error }: { onStart(role: Role): void; error?: unknown }) {
  const texts = useTexts()
  const t = texts.home
  return (
    <main>
      <div className="bg-box text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-x-16 gap-y-8 px-5 py-10 md:grid-cols-2 md:py-20">
          <div>
            <h1 className="text-[2.25rem] leading-[1.08] font-extrabold tracking-tight text-balance md:text-6xl">{t.headline}</h1>
            <p className="mt-4 max-w-[34rem] text-xl leading-relaxed">{t.promise}</p>
          </div>
          <div>
            <h2 className="text-2xl font-bold">{t.who}</h2>
            {Boolean(error) && (
              <p role="alert" className="mt-3 rounded-md bg-white px-4 py-3 font-semibold text-gone">
                {errorMessage(error, texts)}
              </p>
            )}
            <ul className="mt-4 grid gap-2.5">
              {ROLES.map((role) => (
                <li key={role}>
                  <button type="button" onClick={() => onStart(role)} className="min-h-18 w-full rounded-md bg-white px-5 py-3 text-left text-navy hover:bg-card">
                    <span className="block text-xl leading-tight font-bold">{texts.roles[role].name}</span>
                    <span className="block">{texts.roles[role].duty}</span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-4 max-w-prose">{t.whoNote}</p>
            <p className="mt-2 max-w-prose">{t.startNote}</p>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-5 py-14 md:py-20">
        <h2 className="text-3xl font-bold">{t.storyTitle}</h2>
        <ol className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {t.story.map(({ title, text }, i) => (
            <li key={title}>
              <p className="text-xl font-bold">
                {i + 1}. {title}
              </p>
              <p className="mt-2">{text}</p>
            </li>
          ))}
          <li className="max-w-sm">
            <StorySlip />
          </li>
        </ol>
      </div>

      <div className="bg-ice">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:grid-cols-[1.25fr_1fr] md:py-20 lg:gap-20">
          <figure>
            <blockquote className="text-[1.75rem] leading-snug font-bold text-balance md:text-4xl">
              {t.quote}
            </blockquote>
            <figcaption className="mt-4 text-slate">{t.quoteBy}</figcaption>
          </figure>
          <div>
            <h2 className="text-2xl font-bold">{t.heardTitle}</h2>
            <p className="mt-3 max-w-prose">{t.heardWho}</p>
            <ul className="mt-3 max-w-prose list-disc space-y-2 pl-5 marker:text-box">
              {t.heard.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <p className="mt-3 max-w-prose text-slate">{t.heardLimit}</p>
          </div>
        </div>
      </div>

      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:grid-cols-2 md:py-20 lg:gap-20">
        <div>
          <h2 className="text-3xl font-bold">{t.surveyTitle}</h2>
          <p className="mt-4 max-w-prose">
            {t.survey}
          </p>
          <p className="mt-3 text-slate">{t.surveyBy}</p>
        </div>
        <div>
          <h2 className="text-3xl font-bold">{t.whyTitle}</h2>
          <p className="mt-4 max-w-prose">
            {t.why}
          </p>
        </div>
      </div>
    </main>
  )
}
