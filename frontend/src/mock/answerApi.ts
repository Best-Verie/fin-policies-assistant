// Answer API. Talks to the backend's /api/ask, or falls back to sample data
// when there is no backend (the GitHub Pages build) or VITE_USE_MOCK=true.
import type { Answer, Language } from '../types'
import { ANSWERS, matchOutcome, type MockAnswer, type Outcome } from './answers'

export type Phase = 'searching' | 'writing'

export class AnswerRequestError extends Error {}

const API_BASE = import.meta.env.VITE_API_BASE ?? ''

/** True when answers come from the sample data instead of the backend. */
export const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true' || (import.meta.env.PROD && !import.meta.env.VITE_API_BASE)

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms)
    signal?.addEventListener('abort', () => {
      clearTimeout(t)
      reject(new DOMException('Aborted', 'AbortError'))
    })
  })

export type AskOptions = {
  onPhase?: (phase: Phase) => void
  signal?: AbortSignal
  /** Prototype only: force a specific sample outcome. */
  outcome?: Outcome
  /** Prototype only: never resolve, to show the loading state. */
  stall?: boolean
}

async function postJson<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  })
  if (!res.ok) {
    let detail = `HTTP ${res.status}`
    try {
      const data = await res.json()
      if (typeof data.detail === 'string') detail = data.detail
    } catch {
      // keep the status code
    }
    throw new AnswerRequestError(detail)
  }
  return res.json() as Promise<T>
}

async function askMock(question: string, language: Language, opts: AskOptions): Promise<Answer> {
  const outcome = opts.outcome ?? matchOutcome(question)
  opts.onPhase?.('searching')
  await wait(1500, opts.signal)
  opts.onPhase?.('writing')
  if (opts.stall) await new Promise<never>(() => {})
  await wait(1600, opts.signal)
  if (outcome === 'error') throw new AnswerRequestError('The answer service did not respond.')
  if (outcome === 'none') {
    return { status: 'insufficient_evidence', language, text: '', citations: [], warnings: [] }
  }
  return ANSWERS[outcome]
}

export async function askQuestion(question: string, language: Language, opts: AskOptions = {}): Promise<Answer> {
  // The prototype's state previews always use sample data.
  if (USE_MOCK || opts.outcome || opts.stall) return askMock(question, language, opts)

  opts.onPhase?.('searching')
  // The backend doesn't stream progress, so switch the label after a moment.
  const phaseTimer = setTimeout(() => opts.onPhase?.('writing'), 1500)
  try {
    return await postJson<Answer>('/api/ask', { question, language }, opts.signal)
  } finally {
    clearTimeout(phaseTimer)
  }
}

export async function explainSimply(answer: Answer, signal?: AbortSignal): Promise<Answer> {
  const simple = (answer as Partial<MockAnswer>).simple_text
  if (USE_MOCK || simple !== undefined) {
    await wait(1300, signal)
    return { ...answer, text: simple ?? answer.text }
  }
  const { text } = await postJson<{ text: string }>('/api/ask/simplify', { text: answer.text, language: answer.language }, signal)
  return { ...answer, text }
}
