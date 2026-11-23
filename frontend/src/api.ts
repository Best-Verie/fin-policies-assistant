export type HealthResult = { ok: boolean; detail: string }

export type PingResponse = {
  reply: string
  model: string
  stop_reason: string
  input_tokens: number
  output_tokens: number
}

async function readError(res: Response): Promise<string> {
  try {
    const body = await res.json()
    return typeof body.detail === 'string' ? body.detail : JSON.stringify(body.detail)
  } catch {
    return `HTTP ${res.status}`
  }
}

export async function checkHealth(path: string): Promise<HealthResult> {
  try {
    const res = await fetch(path)
    if (!res.ok) return { ok: false, detail: await readError(res) }
    const body = await res.json()
    const extras = Object.entries(body)
      .filter(([key]) => key !== 'status')
      .map(([key, value]) => `${key} ${value}`)
      .join(', ')
    return { ok: true, detail: extras || 'ok' }
  } catch {
    return { ok: false, detail: 'API not reachable. Is the backend running on port 8000?' }
  }
}

export type SearchHit = {
  score: number
  document: string
  institution: string
  legal_status: string
  pages: string
  language: string
  text: string
}

export type DocumentSummary = {
  source_file: string
  title: string
  institution: string
  legal_status: string
  page_count: number
  chunks: number
  searchable: boolean
}

export async function listDocuments(): Promise<DocumentSummary[]> {
  const res = await fetch('/api/documents')
  if (!res.ok) throw new Error(await readError(res))
  return res.json()
}

export async function searchDocuments(question: string, topK = 5): Promise<SearchHit[]> {
  const res = await fetch('/api/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question, top_k: topK }),
  })
  if (!res.ok) throw new Error(await readError(res))
  const body = await res.json()
  return body.results
}

export async function pingClaude(message: string): Promise<PingResponse> {
  const res = await fetch('/api/claude/ping', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message }),
  })
  if (!res.ok) throw new Error(await readError(res))
  return res.json()
}
