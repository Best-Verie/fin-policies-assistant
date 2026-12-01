// Public endpoints: answers, documents, feedback.
import type { Answer, DocumentSummary, Language } from '../types'
import { api } from './client'

export type Phase = 'searching' | 'writing'

export async function askQuestion(
  question: string,
  language: Language,
  opts: { onPhase?: (p: Phase) => void; signal?: AbortSignal } = {},
): Promise<Answer> {
  opts.onPhase?.('searching')
  // The backend doesn't stream progress, so switch the label after a moment.
  const timer = setTimeout(() => opts.onPhase?.('writing'), 1500)
  try {
    return await api<Answer>('/api/ask', { json: { question, language }, signal: opts.signal })
  } finally {
    clearTimeout(timer)
  }
}

export async function explainSimply(answer: Answer, signal?: AbortSignal): Promise<Answer> {
  const { text } = await api<{ text: string }>('/api/ask/simplify', { json: { text: answer.text, language: answer.language }, signal })
  return { ...answer, text }
}

export type FeedbackKind = 'helpful' | 'not_helpful' | 'report'
export type ReportReason = 'wrong' | 'outdated' | 'unsupported'

export function sendFeedback(body: {
  kind: FeedbackKind
  reason?: ReportReason
  question: string
  answer_text: string
  language: Language
}): Promise<void> {
  return api<void>('/api/feedback', { json: body })
}

export function listDocuments(signal?: AbortSignal): Promise<DocumentSummary[]> {
  return api<DocumentSummary[]>('/api/documents', { signal })
}

export function getDocument(id: string, signal?: AbortSignal): Promise<DocumentSummary> {
  return api<DocumentSummary>(`/api/documents/${encodeURIComponent(id)}`, { signal })
}
