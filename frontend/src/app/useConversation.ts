import { useCallback, useEffect, useRef, useState } from 'react'
import { askQuestion, explainSimply, type Phase } from '../mock/answerApi'
import type { Outcome } from '../mock/answers'
import type { Answer, Language } from '../types'

export type ReportReason = 'wrong' | 'outdated' | 'unsupported'

export type Entry = {
  id: string
  question: string
  status: 'loading' | 'done' | 'error'
  phase: Phase
  answer?: Answer
  original?: Answer
  simple: boolean
  simplifying: boolean
  vote: 'up' | 'down' | null
  reportOpen: boolean
  reportSent: boolean
  reportChoice: ReportReason | null
}

export type AskDemoOptions = { outcome?: Outcome; stall?: boolean }

let counter = 0

export function useConversation(lang: Language) {
  const [entries, setEntries] = useState<Entry[]>([])
  const controllers = useRef(new Map<string, AbortController>())

  useEffect(() => {
    const map = controllers.current
    return () => map.forEach((c) => c.abort())
  }, [])

  const update = useCallback((id: string, patch: Partial<Entry>) => {
    setEntries((list) => list.map((e) => (e.id === id ? { ...e, ...patch } : e)))
  }, [])

  const run = useCallback(
    (id: string, question: string, demo?: AskDemoOptions) => {
      controllers.current.get(id)?.abort()
      const controller = new AbortController()
      controllers.current.set(id, controller)
      askQuestion(question, lang, {
        signal: controller.signal,
        outcome: demo?.outcome,
        stall: demo?.stall,
        onPhase: (phase) => update(id, { phase }),
      })
        .then((answer) => update(id, { status: 'done', answer, original: answer, simple: false }))
        .catch((err: unknown) => {
          if (err instanceof DOMException && err.name === 'AbortError') return
          update(id, { status: 'error' })
        })
        .finally(() => controllers.current.delete(id))
    },
    [lang, update],
  )

  const ask = useCallback(
    (question: string, demo?: AskDemoOptions) => {
      const q = question.trim()
      if (!q) return
      const id = `q${++counter}`
      setEntries((list) => [
        ...list,
        { id, question: q, status: 'loading', phase: 'searching', simple: false, simplifying: false, vote: null, reportOpen: false, reportSent: false, reportChoice: null },
      ])
      run(id, q, demo)
    },
    [run],
  )

  const retry = useCallback(
    (id: string) => {
      const entry = entries.find((e) => e.id === id)
      if (!entry) return
      update(id, { status: 'loading', phase: 'searching' })
      run(id, entry.question)
    },
    [entries, run, update],
  )

  const toggleSimple = useCallback(
    (id: string) => {
      const entry = entries.find((e) => e.id === id)
      if (!entry?.original) return
      if (entry.simple) {
        update(id, { simple: false, answer: entry.original })
        return
      }
      update(id, { simplifying: true })
      explainSimply(entry.original)
        .then((simpler) => update(id, { simplifying: false, simple: true, answer: simpler }))
        .catch(() => update(id, { simplifying: false }))
    },
    [entries, update],
  )

  const clear = useCallback(() => {
    controllers.current.forEach((c) => c.abort())
    controllers.current.clear()
    setEntries([])
  }, [])

  return { entries, ask, retry, toggleSimple, update, clear }
}

export type Conversation = ReturnType<typeof useConversation>
