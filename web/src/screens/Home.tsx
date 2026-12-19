import { useEffect, useState } from 'react'
import { useTexts } from '../i18n'
import type { CodeState } from '../lib/trip'
import Slip from '../ui/Slip'

/** One wasted trip, told by the slip itself. */
const STORY: CodeState[] = ['Reserved', 'Claimable', 'Paid']

function StorySlip() {
  const t = useTexts()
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
  return <Slip code="7K3QX-9MZ4T" clinic={t.funder.trialClinic} trip={{ vaccines: ['bcg'], children: 2, state: STORY[at] }} />
}

function Door({ name, note, onOpen }: { name: string; note: string; onOpen(): void }) {
  return (
    <li>
      <button type="button" onClick={onOpen} className="w-full rounded-md bg-white px-5 py-5 text-left text-navy hover:bg-card">
        <span className="block text-2xl leading-tight font-bold">{name}</span>
        <span className="mt-1 block">{note}</span>
      </button>
    </li>
  )
}

interface Props {
  onFamily(): void
  onLogin(): void
  onTrial(): void
}

export default function Home({ onFamily, onLogin, onTrial }: Props) {
  const t = useTexts().home
  return (
    <main>
      <div className="bg-box text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-x-16 gap-y-8 px-5 py-10 md:grid-cols-2 md:py-20">
          <div>
            <h1 className="text-[2.25rem] leading-[1.08] font-extrabold tracking-tight text-balance md:text-6xl">{t.headline}</h1>
            <p className="mt-4 max-w-[34rem] text-xl leading-relaxed">{t.promise}</p>
          </div>
          <div>
            <ul className="grid gap-3">
              <Door name={t.family} note={t.familyNote} onOpen={onFamily} />
              <Door name={t.login} note={t.loginNote} onOpen={onLogin} />
            </ul>
            <p className="mt-5">
              {t.discover}{' '}
              <button type="button" onClick={onTrial} className="min-h-11 font-bold underline underline-offset-4">
                {t.trial}
              </button>
            </p>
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
