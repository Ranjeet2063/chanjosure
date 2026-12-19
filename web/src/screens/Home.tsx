import { useEffect, useState } from 'react'
import { useTexts } from '../i18n'
import type { Slip as SlipData } from '../lib/demo'
import { errorMessage } from '../lib/errors'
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

export default function Home({ onStart, error }: { onStart(): void; error?: unknown }) {
  const texts = useTexts()
  const t = texts.home
  return (
    <main>
      <div className="bg-box text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-14 md:grid-cols-[1.25fr_1fr] md:py-24 lg:gap-20">
          <div>
            <h1 className="text-[2.5rem] leading-[1.08] font-extrabold tracking-tight text-balance md:text-6xl">
              {t.headline}
            </h1>
            <p className="mt-5 max-w-[34rem] text-xl leading-relaxed">
              {t.promise}
            </p>
            <button type="button" onClick={onStart} className="mt-8 min-h-14 rounded-md bg-card px-7 text-xl font-bold text-navy hover:bg-white">
              {t.start}
            </button>
            <p className="mt-3 max-w-prose">{t.startNote}</p>
            {Boolean(error) && (
              <p role="alert" className="mt-4 max-w-prose rounded-md bg-white px-4 py-3 font-semibold text-gone">
                {errorMessage(error, texts)}
              </p>
            )}
          </div>
          <div className="w-full max-w-sm justify-self-center text-navy md:rotate-2">
            <StorySlip />
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-5 py-14 md:py-20">
        <h2 className="text-3xl font-bold">{t.storyTitle}</h2>
        <ol className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {t.story.map(({ title, text }, i) => (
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
