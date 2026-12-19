import { useCallback, useEffect, useRef, useState } from 'react'
import type { Label } from '../i18n'
import { attempt } from './attempt'
import type { ChainEvent } from './history'
import type { ProgramState } from './registry'
import { eventReader, getProgram } from './trip'

const POLL = 6000

/** A program as it stands on the network, refreshed by itself on every phone. */
export function useProgram(id: number | undefined) {
  const [state, setState] = useState<ProgramState>()
  const [events, setEvents] = useState<ChainEvent[]>([])
  const [error, setError] = useState<unknown>()
  const reader = useRef<{ id: number; read: () => Promise<ChainEvent[]> }>(undefined)

  const refresh = useCallback(async () => {
    if (!id) return
    if (reader.current?.id !== id) reader.current = { id, read: eventReader(id) }
    const { read } = reader.current
    // The history is a comfort: without it, everything else still works.
    read().then((all) => reader.current?.id === id && setEvents(all), () => {})
    try {
      const next = await getProgram(id)
      if (reader.current.id === id) {
        setState(next)
        setError(undefined)
      }
    } catch (e) {
      setError(e)
    }
  }, [id])

  useEffect(() => {
    setState(undefined)
    setEvents([])
    setError(undefined)
    void refresh()
    const timer = setInterval(() => !document.hidden && void refresh(), POLL)
    return () => clearInterval(timer)
  }, [refresh])

  return { state: state?.id === id ? state : undefined, events, error, refresh }
}

export interface Sending {
  /** What is on its way right now. */
  busy?: Label
  checking: boolean
  /** What went wrong, as thrown: the screen puts it into words. */
  error?: unknown
  /** Sends one transaction. True once it is recorded. */
  act(label: Label, run: () => Promise<{ txHash: string }>, landed: () => Promise<boolean>): Promise<boolean>
}

export function useSending(after: () => Promise<void>): Sending {
  const [busy, setBusy] = useState<Label>()
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState<unknown>()
  const sending = useRef(false)

  const act: Sending['act'] = async (label, run, landed) => {
    // The ref, not the state, stops a fast double click.
    if (sending.current) return false
    sending.current = true
    setBusy(label)
    setError(undefined)
    try {
      await attempt(run, landed, () => setChecking(true))
      await after()
      return true
    } catch (e) {
      setError(e)
      return false
    } finally {
      setBusy(undefined)
      setChecking(false)
      sending.current = false
    }
  }
  return { busy, checking, error, act }
}
