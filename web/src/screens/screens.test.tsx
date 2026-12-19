// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { Actions, DemoData, Slip, Trip } from '../lib/demo'
import { codeHash } from '../lib/trip'
import type { Demo as DemoState } from '../lib/useDemo'
import Agent from './Agent'
import Demo from './Demo'
import Funder from './Funder'
import Health from './Health'
import Home from './Home'
import Parent from './Parent'

afterEach(cleanup)

const CODE = '7K3QX-9MZ4T'
let hash = ''
beforeAll(async () => {
  hash = await codeHash(CODE)
})

const actions = (): Actions => ({
  setOffered: vi.fn(), announce: vi.fn(), take: vi.fn(), markVaccinated: vi.fn(), markMissing: vi.fn(), pay: vi.fn(),
  setCenterActive: vi.fn(), setAgentActive: vi.fn(), setDailyCap: vi.fn(),
})
const data = (over: Partial<DemoData> = {}): DemoData => ({
  amount: 1, dailyCap: 20, offered: ['bcg', 'opv', 'mr', 'cholera'],
  stock: {
    bcg: { state: 'Available', since: Date.now() },
    opv: { state: 'Absent', since: Date.now() - 21 * 86_400_000 },
    mr: { state: 'Unconfirmed', since: 0 },
    cholera: { state: 'Available', since: Date.now() },
  },
  funds: { balance: 90, reserved: 10 }, record: { kept: 1, broken: 2 }, centerActive: true, agentActive: true, trips: [], proofs: [],
  ...over,
})
const trip = (state: Trip['state']): Trip => ({ hash, vaccines: ['bcg', 'cholera'], children: 3, state, missing: [], at: 0, deadline: Date.now() + 1e6 })
const slip = (state: Trip['state']): Slip => ({ code: CODE, trip: trip(state) })
const button = (name: RegExp | string) => screen.queryByRole('button', { name }) as HTMLButtonElement | null
const tick = (name: RegExp | string) => fireEvent.click(screen.getByRole('checkbox', { name }))
const show = (Screen: typeof Parent, over: Partial<DemoData> = {}, slips: Slip[] = [], busy = false) => {
  const a = actions()
  const { container } = render(<Screen data={data(over)} slips={slips} actions={a} busy={busy} />)
  return { a, container }
}

it('Home asks who you are first', () => {
  const start = vi.fn()
  render(<Home onStart={start} />)
  expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual([
    expect.stringMatching(/^Caregiver/), expect.stringMatching(/^Clinic clerk/), expect.stringMatching(/^Mobile money agent/), expect.stringMatching(/^Donor/),
  ])
  fireEvent.click(button(/^Mobile money agent/)!)
  expect(start).toHaveBeenCalledWith('agent')
})

describe('Parent', () => {
  it('takes one slip for the whole family, for what is there', () => {
    const { a } = show(Parent)
    fireEvent.click(button('One child more')!)
    fireEvent.click(button('One child more')!)
    fireEvent.change(screen.getByLabelText('Child 3: next appointment'), { target: { value: 'cholera' } })
    expect(screen.getByText('Missing for 21 days')).toBeTruthy()
    expect(screen.getByText(/covers only the vaccines/)).toBeTruthy()
    fireEvent.click(button('Take my slip')!)
    expect(a.take).toHaveBeenCalledWith(['bcg', 'cholera'], 3)
  })
  it('stops at five children and at one', () => {
    show(Parent)
    expect(button('One child fewer')!.disabled).toBe(true)
    for (let i = 0; i < 4; i++) fireEvent.click(button('One child more')!)
    expect(button('One child more')!.disabled).toBe(true)
    expect(screen.getAllByRole('combobox')).toHaveLength(5)
  })
  it('offers no slip when nothing is confirmed', () => {
    show(Parent)
    fireEvent.change(screen.getByLabelText(/Child 1/), { target: { value: 'm9' } })
    expect(button('Take my slip')).toBeNull()
    expect(screen.getByText(/Do not pay for transport yet/)).toBeTruthy()
  })
  it('says when a vaccine is not given in the area', () => {
    show(Parent)
    fireEvent.change(screen.getByLabelText(/Child 1/), { target: { value: 'm6' } })
    expect(screen.getByText('Not given in this area')).toBeTruthy()
  })
  it('keeps one slip at a time, then allows the next', () => {
    show(Parent, {}, [slip('Reserved')])
    expect(screen.getByText(CODE)).toBeTruthy()
    expect(button('Take my slip')).toBeNull()
    cleanup()
    show(Parent, {}, [slip('Vaccinated')])
    expect(button('Take my slip')).toBeTruthy()
  })
  it('gives nothing at a suspended clinic, nor twice in a row', () => {
    show(Parent, { centerActive: false })
    expect(button('Take my slip')).toBeNull()
    cleanup()
    show(Parent, {}, [], true)
    expect(button('Take my slip')!.disabled).toBe(true)
  })
})

describe('Health', () => {
  it('announces the whole day at once, keeping yesterday’s stockout', () => {
    const { a } = show(Health)
    tick('Measles and rubella is there')
    fireEvent.click(button('Announce today’s vaccines')!)
    expect(a.announce).toHaveBeenCalledWith(['bcg', 'cholera'], ['opv', 'mr'])
  })
  it('opens a slip typed by hand and settles the family', async () => {
    const { a, container } = show(Health, { trips: [trip('Reserved')] })
    expect(container.textContent).toContain('Expected: 1 family, 3 children')
    fireEvent.change(screen.getByLabelText(/code on the slip/i), { target: { value: '7k3qx 9mz4t' } })
    fireEvent.click(button('Open the slip')!)
    fireEvent.click(await screen.findByRole('button', { name: 'Everyone vaccinated' }))
    expect(a.markVaccinated).toHaveBeenCalledWith(CODE)
  })
  it('names the missing vaccine before opening a refund', async () => {
    const { a } = show(Health, { trips: [trip('Reserved')] }, [slip('Reserved')])
    fireEvent.click(button(`Use ${CODE}`)!)
    await screen.findByRole('button', { name: 'Everyone vaccinated' })
    expect(button('Open the refund')!.disabled).toBe(true)
    tick('BCG is missing')
    expect(button('Everyone vaccinated')!.disabled).toBe(true)
    fireEvent.click(button('Open the refund')!)
    expect(a.markMissing).toHaveBeenCalledWith(CODE, ['bcg'])
  })
  it('explains a mistyped, unknown or settled code', async () => {
    show(Health, { trips: [trip('Paid')] })
    const type = (value: string) => {
      fireEvent.change(screen.getByLabelText(/code on the slip/i), { target: { value } })
      fireEvent.click(button('Open the slip')!)
    }
    type('7K3')
    expect((await screen.findByRole('alert')).textContent).toBe('This code is not valid. Check the 10 characters.')
    type('00000-00000')
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('We could not find this code or program.'))
    type(CODE)
    expect(await screen.findByText('This slip was already paid back.')).toBeTruthy()
  })
  it('lets the clinic choose and add the vaccines of its area', () => {
    const { a } = show(Health)
    tick('Malaria')
    tick('Oral polio')
    fireEvent.change(screen.getByLabelText('Add another vaccine'), { target: { value: 'Typhoïde' } })
    fireEvent.click(button('Add')!)
    expect(screen.getByRole('checkbox', { name: 'Typhoide' })).toBeTruthy()
    fireEvent.click(button('Save my list')!)
    expect(a.setOffered).toHaveBeenCalledWith(['bcg', 'mr', 'cholera', 'malaria', 'typhoide'])
  })
  it('cannot announce while suspended', () => {
    show(Health, { centerActive: false })
    expect(button('Announce today’s vaccines')!.disabled).toBe(true)
    expect(screen.getByText(/suspended this clinic/)).toBeTruthy()
  })
})

describe('Agent', () => {
  it('pays only a slip whose refund is open', async () => {
    const { a } = show(Agent, { trips: [trip('Claimable')] }, [slip('Claimable')])
    fireEvent.click(button(`Use ${CODE}`)!)
    fireEvent.click(await screen.findByRole('button', { name: 'Pay transport' }))
    expect(screen.getByText(/^Give \$1\.00 to the family/)).toBeTruthy()
    expect(a.pay).toHaveBeenCalledWith(CODE)
    cleanup()
    show(Agent, { trips: [trip('Reserved')] })
    fireEvent.change(screen.getByLabelText(/code on the slip/i), { target: { value: CODE } })
    fireEvent.click(button('Open the slip')!)
    expect(await screen.findByText(/has not opened the refund/)).toBeTruthy()
    expect(button('Pay transport')).toBeNull()
  })
})

describe('Funder', () => {
  it('sees money, stockouts and kept promises', () => {
    const { container } = show(Funder)
    for (const text of ['$90.00', '$10.00', '1 of 3', 'Oral polio', 'Missing for 21 days', 'More than half']) expect(container.textContent).toContain(text)
  })
  it('suspends, restores and limits', () => {
    const { a } = show(Funder, { agentActive: false, record: { kept: 1, broken: 1 } })
    expect(screen.queryByText(/More than half/)).toBeNull()
    fireEvent.click(button('Suspend demo health centre')!)
    expect(a.setCenterActive).toHaveBeenCalledWith(false)
    fireEvent.click(button('Approve mobile money agent again')!)
    expect(a.setAgentActive).toHaveBeenCalledWith(true)
    expect(button('Change the limit')!.disabled).toBe(true)
    fireEvent.change(screen.getByLabelText('Slips per clinic and per day'), { target: { value: '5' } })
    fireEvent.click(button('Change the limit')!)
    expect(a.setDailyCap).toHaveBeenCalledWith(5)
  })
})

describe('Demo', () => {
  const demo = (over: Partial<DemoState>): DemoState => ({
    phase: 'ready', checking: false, program: 12, role: 'parent', roles: ['parent', 'center', 'agent', 'funder'],
    data: data({ stock: {} }), slips: [], actions: actions(), start: vi.fn(), play: vi.fn(), invite: () => 'https://x/#join=1', leave: vi.fn(), ...over,
  })
  it('says whose turn it is and leads there', () => {
    const d = demo({})
    render(<Demo demo={d} />)
    expect(screen.getByText('Next: Clinic clerk')).toBeTruthy()
    fireEvent.click(button('Continue as clinic clerk')!)
    expect(d.play).toHaveBeenCalledWith('center')
  })
  it('keeps an invited phone in its own role', () => {
    render(<Demo demo={demo({ roles: ['parent'] })} />)
    expect(button(/Continue as/)).toBeNull()
    expect(button(/Send the link/)).toBeNull()
    expect(screen.getByText('The clerk has to announce today’s vaccines.')).toBeTruthy()
    expect(screen.getByText(/Linked to demo 12/)).toBeTruthy()
  })
  it('copies an invitation when the phone cannot share', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    render(<Demo demo={demo({})} />)
    fireEvent.click(button('Send the link to the clinic clerk')!)
    expect(await screen.findByText(/Link copied/)).toBeTruthy()
    expect(writeText.mock.calls[0][0]).toContain('https://x/#join=1')
    vi.unstubAllGlobals()
  })
})
