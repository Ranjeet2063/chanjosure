// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Actions, DemoData, Slip } from '../lib/demo'
import Agent from './Agent'
import Funder from './Funder'
import Health from './Health'
import Parent from './Parent'

afterEach(cleanup)

const actions = (): Actions => ({
  announce: vi.fn(), take: vi.fn(), markVaccinated: vi.fn(), markNoVaccine: vi.fn(), pay: vi.fn(),
})
const data = (over: Partial<DemoData> = {}): DemoData => ({
  stock: { bcg: { state: 'Available', since: Date.now() }, polio: { state: 'Absent', since: Date.now() - 21 * 86_400_000 } },
  funds: { balance: 90, reserved: 10 },
  record: { kept: 1, broken: 2 },
  slips: [],
  ...over,
})
const slip = (state: Slip['state']): Slip => ({ code: '7K3QX-9MZ4T', vaccine: 'bcg', state, deadline: Date.now() + 1e6 })
const button = (name: RegExp) => screen.queryByRole('button', { name }) as HTMLButtonElement | null

describe('Parent', () => {
  it('offers a code only for an available vaccine', () => {
    const a = actions()
    render(<Parent data={data()} actions={a} busy={false} />)
    expect(button(/code for Polio/)).toBeNull()
    expect(button(/code for Measles/)).toBeNull()
    expect(screen.getAllByText('Not confirmed today')).toHaveLength(2)
    fireEvent.click(button(/code for BCG/)!)
    expect(a.take).toHaveBeenCalledWith('bcg')
  })
  it('shows how long a vaccine has been missing', () => {
    render(<Parent data={data()} actions={actions()} busy={false} />)
    expect(screen.getByText('Missing for 21 days')).toBeTruthy()
  })
  it('tells people who walk that they need no code', () => {
    const { container } = render(<Parent data={data()} actions={actions()} busy={false} />)
    expect(container.textContent).toMatch(/Walking/)
  })
  it('cannot send twice while a transaction is on its way', () => {
    render(<Parent data={data()} actions={actions()} busy />)
    expect(button(/code for BCG/)!.disabled).toBe(true)
  })
})

describe('Health', () => {
  it('announces each vaccine', () => {
    const a = actions()
    render(<Health data={data()} actions={a} busy={false} />)
    fireEvent.click(button(/Polio is available/)!)
    fireEvent.click(button(/BCG is absent/)!)
    expect(a.announce).toHaveBeenNthCalledWith(1, 'polio', true)
    expect(a.announce).toHaveBeenNthCalledWith(2, 'bcg', false)
  })
  it('settles a code typed by hand', () => {
    const a = actions()
    render(<Health data={data()} actions={a} busy={false} />)
    fireEvent.change(screen.getByLabelText(/code on the slip/i), { target: { value: '7k3qx 9mz4t' } })
    fireEvent.click(button(/^No vaccine/)!)
    expect(a.markNoVaccine).toHaveBeenCalledWith('7K3QX-9MZ4T')
  })
  it('explains a mistyped code and sends nothing', () => {
    const a = actions()
    render(<Health data={data()} actions={a} busy={false} />)
    fireEvent.change(screen.getByLabelText(/code on the slip/i), { target: { value: '7K3' } })
    fireEvent.click(button(/^Vaccinated/)!)
    expect(a.markVaccinated).not.toHaveBeenCalled()
    expect(screen.getByRole('alert').textContent).toBe('This code is not valid. Check the 10 characters.')
  })
  it('lets the demo hand over the slip in one click', () => {
    const a = actions()
    render(<Health data={data({ slips: [slip('Reserved')] })} actions={a} busy={false} />)
    fireEvent.click(button(/Use 7K3QX-9MZ4T/)!)
    fireEvent.click(button(/^Vaccinated/)!)
    expect(a.markVaccinated).toHaveBeenCalledWith('7K3QX-9MZ4T')
  })
})

it('Health shows the arrival form first when a slip is waiting', () => {
  const titles = () => screen.getAllByRole('heading').map((h) => h.textContent)
  const { rerender } = render(<Health data={data()} actions={actions()} busy={false} />)
  expect(titles()[0]).toMatch(/vaccines/)
  rerender(<Health data={data({ slips: [slip('Reserved')] })} actions={actions()} busy={false} />)
  expect(titles()[0]).toMatch(/arrives/)
})

it('Agent pays a refundable slip', () => {
  const a = actions()
  render(<Agent data={data({ slips: [slip('Claimable')] })} actions={a} busy={false} />)
  fireEvent.click(button(/Use 7K3QX-9MZ4T/)!)
  fireEvent.click(button(/^Pay transport/)!)
  expect(a.pay).toHaveBeenCalledWith('7K3QX-9MZ4T')
})

it('Funder sees money, stockouts and kept promises, without a score', () => {
  const { container } = render(<Funder data={data()} actions={actions()} busy={false} />)
  expect(container.textContent).toContain('90 XLM')
  expect(container.textContent).toContain('10 XLM')
  expect(container.textContent).toContain('1 of 3')
  expect(container.textContent).toContain('Polio')
  expect(container.textContent).toContain('Missing for 21 days')
  expect(container.textContent).not.toMatch(/%|rank/i)
})
