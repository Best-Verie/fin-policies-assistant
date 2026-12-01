// Mock answer API. Swap these functions for real fetch calls once the
// backend's /api/ask endpoint exists; the return types already match.
import type { Answer, Language } from '../types'
import { ANSWERS, matchOutcome, type MockAnswer, type Outcome } from './answers'

export type Phase = 'searching' | 'writing'

export class AnswerRequestError extends Error {}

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

export async function askQuestion(question: string, language: Language, opts: AskOptions = {}): Promise<Answer> {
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

export async function explainSimply(answer: Answer, signal?: AbortSignal): Promise<Answer> {
  await wait(1300, signal)
  const simple = (answer as Partial<MockAnswer>).simple_text
  return { ...answer, text: simple ?? answer.text }
}
