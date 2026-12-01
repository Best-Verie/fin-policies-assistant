import { useEffect, useState } from 'react'
import { checkHealth, pingClaude, type HealthResult, type PingResponse } from '../api'
import SearchPanel from './SearchPanel'

type Check = { label: string; path: string; result?: HealthResult }

const CHECKS: Check[] = [
  { label: 'API', path: '/api/health' },
  { label: 'Database + pgvector', path: '/api/health/db' },
]

function StatusRow({ check }: { check: Check }) {
  const { result } = check
  const color = !result ? 'bg-gray-300' : result.ok ? 'bg-green-500' : 'bg-red-500'
  return (
    <li className="flex items-start gap-3 py-2">
      <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${color}`} />
      <div>
        <p className="font-medium">{check.label}</p>
        <p className="text-sm text-gray-600 break-all">{result ? result.detail : 'Checking...'}</p>
      </div>
    </li>
  )
}

export default function DevDashboard() {
  const [checks, setChecks] = useState<Check[]>(CHECKS)
  const [message, setMessage] = useState('In one sentence, what does the National Bank of Rwanda do?')
  const [reply, setReply] = useState<PingResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    Promise.all(CHECKS.map(async (c) => ({ ...c, result: await checkHealth(c.path) }))).then(setChecks)
  }, [])

  async function handleSend(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setReply(null)
    try {
      setReply(await pingClaude(message))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen bg-gray-50 text-gray-900">
      <div className="mx-auto max-w-2xl px-4 py-10">
        <h1 className="text-2xl font-semibold">Rwanda Financial Policy Assistant</h1>
        <p className="mt-1 text-gray-600">Development dashboard: system status, document search and a Claude test.</p>
        <p className="mt-2 text-sm">
          <a href="#/ask" className="text-blue-700 underline">
            Back to the app
          </a>
        </p>

        <section className="mt-8 rounded-lg border border-gray-200 bg-white p-5">
          <h2 className="font-semibold">System status</h2>
          <ul className="mt-2 divide-y divide-gray-100">
            {checks.map((c) => (
              <StatusRow key={c.path} check={c} />
            ))}
          </ul>
        </section>

        <SearchPanel />

        <section className="mt-6 rounded-lg border border-gray-200 bg-white p-5">
          <h2 className="font-semibold">Claude test</h2>
          <form onSubmit={handleSend} className="mt-3 space-y-3">
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={3}
              className="w-full rounded-md border border-gray-300 p-2 focus:border-blue-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !message.trim()}
              className="rounded-md bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? 'Waiting for Claude...' : 'Send'}
            </button>
          </form>

          {error && <p className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p>}

          {reply && (
            <div className="mt-4 space-y-2">
              <p className="whitespace-pre-wrap rounded-md bg-gray-50 p-3">{reply.reply}</p>
              <p className="text-xs text-gray-500">
                {reply.model} · {reply.input_tokens} in / {reply.output_tokens} out tokens
              </p>
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
