// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Actions, DemoData } from '../lib/demo'
import { errorMessage } from '../lib/errors'
import { stockText } from '../lib/stock'
import Health from '../screens/Health'
import Proofs from '../ui/Proofs'
import Slip from '../ui/Slip'
import { en, fr, LanguageProvider, LanguageSwitch, pickLanguage } from '.'

beforeEach(() => localStorage.clear())
afterEach(cleanup)

const actions = {} as Actions
const data: DemoData = {
  amount: 10, dailyCap: 20, offered: ['bcg'], stock: { bcg: { state: 'Absent', since: Date.now() - 21 * 86_400_000 } },
  funds: { balance: 500, reserved: 0 }, record: { kept: 0, broken: 0 }, centerActive: true, agentActive: true, trips: [], proofs: [],
}

describe('pickLanguage', () => {
  it('follows the phone, with English for everyone else', () => {
    expect(pickLanguage(null, ['fr-CD', 'en'])).toBe('fr')
    expect(pickLanguage(null, ['en-US', 'fr'])).toBe('en')
    expect(pickLanguage(null, ['sw'])).toBe('en')
    expect(pickLanguage(null, ['sw-CD', 'fr'])).toBe('fr')
    expect(pickLanguage(null, [])).toBe('en')
  })
  it('prefers what the person chose', () => {
    expect(pickLanguage('en', ['fr'])).toBe('en')
    expect(pickLanguage('xx', ['fr'])).toBe('fr')
  })
})

describe('LanguageSwitch', () => {
  it('translates the page at once, including what is already recorded, and remembers', () => {
    const page = (
      <LanguageProvider initial="en">
        <LanguageSwitch />
        <Health data={data} slips={[]} actions={actions} busy={false} />
        <Proofs proofs={[{ label: ['noVaccine', ['mr']], txHash: 'abc', at: 0 }]} />
      </LanguageProvider>
    )
    const { container } = render(page)
    expect(container.textContent).toContain('Refund open, missing: Measles and rubella')
    fireEvent.click(screen.getByRole('button', { name: 'Français' }))
    expect(container.textContent).toContain('Vaccins du jour')
    expect(container.textContent).toContain('Manque depuis 21 jours')
    expect(container.textContent).toContain('Remboursement ouvert, il manque\u00a0: Rougeole-rubéole (RR)')
    expect(container.textContent).not.toMatch(/Available|Check it|family arrives/)
    expect(document.documentElement.lang).toBe('fr')
    expect(document.title).toBe(fr.title)
    expect(localStorage.getItem('chanjosure-language')).toBe('fr')
    expect(screen.getByRole('button', { name: 'Français' }).getAttribute('aria-pressed')).toBe('true')
  })
})

it('translates a stamp without stamping the slip again', () => {
  const { container } = render(
    <LanguageProvider initial="en">
      <LanguageSwitch />
      <Slip slip={{ code: '7K3QX-9MZ4T', trip: { vaccines: ['bcg'], children: 1, state: 'Paid' } }} />
    </LanguageProvider>,
  )
  const stamp = container.querySelector('.stamp')
  fireEvent.click(screen.getByRole('button', { name: 'Français' }))
  expect(container.querySelector('.stamp')).toBe(stamp)
  expect(stamp?.textContent).toBe('Remboursé')
})

it('explains errors and stockouts in French', () => {
  expect(errorMessage(new Error('Error(Contract, #8)'), fr)).toBe('Ce code a déjà servi, ou il n’est pas prêt pour cette étape.')
  expect(errorMessage(new Error('Invalid code'), fr)).toBe('Ce code n’est pas valable. Vérifiez les 10 caractères.')
  expect(stockText({ state: 'Absent', since: Date.now() - 86_400_000 }, Date.now(), fr)).toBe('Manque depuis 1 jour')
})

it('leaves no English sentence in the French version', () => {
  const leaves = (a: unknown, b: unknown, path = ''): string[] => {
    if (typeof a === 'string') return a === b ? [path] : []
    if (a && typeof a === 'object') return Object.keys(a).flatMap((k) => leaves(a[k as never], (b as never)[k], `${path}.${k}`))
    return []
  }
  // Names that are the same in both languages.
  expect(leaves(en, fr).sort()).toEqual(['.money.names.EUR', '.vaccines.bcg'])
})
