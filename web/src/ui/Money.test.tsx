// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { LanguageProvider } from '../i18n'
import { CurrencyPicker, CurrencyProvider, formatMoney, useMoney } from './Money'

beforeEach(() => localStorage.clear())
afterEach(cleanup)

const plain = (s: string | null) => (s ?? '').replace(/[\u00a0\u202f]/g, ' ')

it('shows one dollar in each currency', () => {
  expect(formatMoney(1, 'USD', 'en')).toBe('$1.00')
  expect(plain(formatMoney(1, 'CDF', 'en'))).toBe('2,267 FC')
  expect(formatMoney(1, 'EUR', 'en')).toBe('€0.93')
  expect(plain(formatMoney(1, 'USD', 'fr'))).toBe('1,00 $')
  expect(plain(formatMoney(50, 'CDF', 'fr'))).toBe('113 350 FC')
  expect(plain(formatMoney(1, 'EUR', 'fr'))).toBe('0,93 €')
})

const Fare = () => <p data-testid="fare">{useMoney()(1)}</p>
const page = (initial: 'fr' | 'en') => (
  <LanguageProvider initial={initial}>
    <CurrencyProvider>
      <CurrencyPicker />
      <Fare />
      <CurrencyPicker />
    </CurrencyProvider>
  </LanguageProvider>
)
const fare = () => plain(screen.getByTestId('fare').textContent)

it('starts in francs in French and in dollars in English, then follows the person', () => {
  render(page('en'))
  expect(fare()).toBe('$1.00')
  cleanup()
  render(page('fr'))
  expect(fare()).toBe('2 267 FC')
  fireEvent.click(screen.getAllByRole('button', { name: 'Euro' })[0])
  expect(fare()).toBe('0,93 €')
  expect(screen.getAllByRole('button', { name: 'Euro' })[1].getAttribute('aria-pressed')).toBe('true')
  cleanup()
  render(page('fr'))
  expect(fare()).toBe('0,93 €')
})
