import { createContext, type ReactNode, useContext, useEffect, useState } from 'react'
import { en, vaccineName } from './en'
import { fr } from './fr'

export { en, fr, vaccineName }
export type Texts = typeof en
export type Language = 'en' | 'fr'
const TEXTS: Record<Language, Texts> = { en, fr }
const STORE = 'chanjosure-language'

/** A recorded step, kept without words so that it can be read in any language. */
export type Label = { [K in keyof Texts['events']]: [K, ...Parameters<Texts['events'][K]>] }[keyof Texts['events']]
export const say = ([event, ...args]: Label, t: Texts): string =>
  (t.events[event] as (...a: unknown[]) => string)(...args)

/** The person's own choice first, then the phone's languages, then English. */
export function pickLanguage(saved: string | null, preferred: readonly string[]): Language {
  if (saved === 'en' || saved === 'fr') return saved
  for (const tag of preferred) {
    const language = tag.slice(0, 2).toLowerCase()
    if (language === 'en' || language === 'fr') return language
  }
  return 'en'
}

function savedLanguage(): string | null {
  try {
    return localStorage.getItem(STORE)
  } catch {
    return null
  }
}

const Context = createContext<{ language: Language; setLanguage(l: Language): void }>({
  language: 'en',
  setLanguage: () => {},
})

export function LanguageProvider({ children, initial }: { children: ReactNode; initial?: Language }) {
  const [language, set] = useState<Language>(() => initial ?? pickLanguage(savedLanguage(), navigator.languages))
  useEffect(() => {
    document.documentElement.lang = language
    document.title = TEXTS[language].title
  }, [language])
  const setLanguage = (next: Language) => {
    set(next)
    try {
      localStorage.setItem(STORE, next)
    } catch {
      // Private mode: the choice lasts until the page closes.
    }
  }
  return <Context value={{ language, setLanguage }}>{children}</Context>
}

export const useTexts = (): Texts => TEXTS[useContext(Context).language]

export const useLanguage = (): Language => useContext(Context).language

export function LanguageSwitch() {
  const { language, setLanguage } = useContext(Context)
  const t = TEXTS[language]
  return (
    <div role="group" aria-label={t.languageLabel} className="flex shrink-0">
      {([['fr', 'Français'], ['en', 'English']] as const).map(([id, name]) => (
        <button
          key={id}
          type="button"
          lang={id}
          aria-pressed={language === id}
          onClick={() => setLanguage(id)}
          className="min-h-11 border-2 border-box px-3 font-bold text-box first:rounded-l-md first:border-r-0 last:rounded-r-md last:border-l-0 hover:bg-ice aria-pressed:bg-box aria-pressed:text-white"
        >
          {name}
        </button>
      ))}
    </div>
  )
}
