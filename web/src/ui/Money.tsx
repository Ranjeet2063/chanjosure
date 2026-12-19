import { createContext, type ReactNode, useContext, useState } from 'react'
import { type Language, useLanguage, useTexts } from '../i18n'

export type Currency = 'CDF' | 'USD' | 'EUR'
const CURRENCIES: [Currency, symbol: string][] = [['CDF', 'FC'], ['USD', '$'], ['EUR', '€']]
const STORE = 'chanjosure-currency'

/**
 * For one US dollar. Central Bank of the Congo, December 2026:
 * 1 USD = 2,267 CDF and 1 EUR = 2,435.95 CDF. Indicative, for display only:
 * the fund itself counts in dollars.
 */
const PER_DOLLAR: Record<Currency, number> = { USD: 1, CDF: 2267, EUR: 2267 / 2435.95 }

export function formatMoney(dollars: number, currency: Currency, language: Language): string {
  const digits = currency === 'CDF' ? 0 : 2
  const number = (dollars * PER_DOLLAR[currency]).toLocaleString(language, { minimumFractionDigits: digits, maximumFractionDigits: digits })
  const symbol = CURRENCIES.find(([id]) => id === currency)![1]
  return language === 'en' && currency !== 'CDF' ? `${symbol}${number}` : `${number}\u00a0${symbol}`
}

function saved(): Currency | undefined {
  try {
    const value = localStorage.getItem(STORE)
    return CURRENCIES.find(([id]) => id === value)?.[0]
  } catch {
    return undefined
  }
}

const Context = createContext<{ chosen?: Currency; choose(c: Currency): void }>({ choose: () => {} })

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const [chosen, set] = useState(saved)
  const choose = (next: Currency) => {
    set(next)
    try {
      localStorage.setItem(STORE, next)
    } catch {
      // Private mode: the choice lasts until the page closes.
    }
  }
  return <Context value={{ chosen, choose }}>{children}</Context>
}

function useCurrency(): Currency {
  const language = useLanguage()
  return useContext(Context).chosen ?? (language === 'fr' ? 'CDF' : 'USD')
}

/** Writes an amount in dollars in the currency this person chose. */
export function useMoney(): (dollars: number) => string {
  const currency = useCurrency()
  const language = useLanguage()
  return (dollars) => formatMoney(dollars, currency, language)
}

export function CurrencyPicker() {
  const t = useTexts()
  const current = useCurrency()
  const { choose } = useContext(Context)
  return (
    <div className="my-4">
      <div role="group" aria-label={t.money.label} className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-bold">{t.money.label}</span>
        <span className="flex">
          {CURRENCIES.map(([id, symbol]) => (
            <button
              key={id}
              type="button"
              aria-label={t.money.names[id]}
              aria-pressed={current === id}
              onClick={() => choose(id)}
              className="min-h-11 min-w-12 border-2 border-l-0 border-box px-3 font-bold text-box first:rounded-l-md first:border-l-2 last:rounded-r-md hover:bg-ice aria-pressed:bg-box aria-pressed:text-white"
            >
              {symbol}
            </button>
          ))}
        </span>
      </div>
      {current !== 'USD' && <p className="mt-1 text-slate">{t.money.rate}</p>}
    </div>
  )
}
