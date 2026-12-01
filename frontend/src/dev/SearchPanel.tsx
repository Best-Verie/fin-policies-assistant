import { useEffect, useState } from 'react'
import { listDocuments, searchDocuments, type DocumentSummary, type SearchHit } from '../api'

const LANGUAGE_LABELS: Record<string, string> = {
  en: 'English',
  fr: 'Français',
  rw: 'Kinyarwanda',
  unknown: 'Unknown',
}

const EXAMPLES = [
  'What is the minimum capital for a bank?',
  'Quel est le capital minimum pour une banque ?',
  'Banki igomba kugira imari shingiro ingana iki?',
]

function DocumentList({ docs }: { docs: DocumentSummary[] | null }) {
  if (docs === null) return <p className="text-sm text-gray-500">Loading documents...</p>
  if (docs.length === 0)
    return (
      <p className="text-sm text-gray-600">
        No documents ingested yet. Run <code className="rounded bg-gray-100 px-1">cli ingest</code> first.
      </p>
    )
  return (
    <ul className="space-y-1 text-sm">
      {docs.map((d) => (
        <li key={d.source_file} className="flex flex-wrap items-center gap-x-2">
          <span className="font-medium">{d.title}</span>
          <span className="text-gray-500">
            {d.institution} · {d.legal_status} · {d.page_count} pages · {d.chunks} chunks
          </span>
          {!d.searchable && (
            <span className="rounded bg-amber-100 px-1.5 text-xs text-amber-800">
              no embeddings: re-ingest without --no-embed
            </span>
          )}
        </li>
      ))}
    </ul>
  )
}

function ResultCard({ hit, rank }: { hit: SearchHit; rank: number }) {
  return (
    <li className="rounded-md border border-gray-200 p-3">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-600">
        <span className="font-semibold text-gray-900">#{rank}</span>
        <span className="rounded bg-blue-50 px-1.5 text-blue-800">score {hit.score.toFixed(3)}</span>
        <span>{LANGUAGE_LABELS[hit.language] ?? hit.language}</span>
        <span>·</span>
        <span>pages {hit.pages}</span>
      </div>
      <p className="mt-1 text-sm font-medium">
        {hit.document} <span className="font-normal text-gray-500">({hit.institution}, {hit.legal_status})</span>
      </p>
      <p className="mt-2 text-sm whitespace-pre-wrap text-gray-800">{hit.text}</p>
    </li>
  )
}

export default function SearchPanel() {
  const [docs, setDocs] = useState<DocumentSummary[] | null>(null)
  const [question, setQuestion] = useState(EXAMPLES[0])
  const [hits, setHits] = useState<SearchHit[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    listDocuments()
      .then(setDocs)
      .catch(() => setDocs([]))
  }, [])

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setHits(null)
    try {
      setHits(await searchDocuments(question))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="mt-6 rounded-lg border border-gray-200 bg-white p-5">
      <h2 className="font-semibold">Document search</h2>
      <p className="mt-1 text-sm text-gray-600">
        Finds the most relevant passages. No AI answer yet: that comes in Phase 3.
      </p>

      <div className="mt-4">
        <h3 className="text-sm font-medium text-gray-700">Ingested documents</h3>
        <div className="mt-1">
          <DocumentList docs={docs} />
        </div>
      </div>

      <form onSubmit={handleSearch} className="mt-4 space-y-2">
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          className="w-full rounded-md border border-gray-300 p-2 focus:border-blue-500 focus:outline-none"
          placeholder="Ask in English, French or Kinyarwanda"
        />
        <div className="flex flex-wrap gap-2">
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => setQuestion(ex)}
              className="rounded-full border border-gray-300 px-2.5 py-0.5 text-xs text-gray-700 hover:bg-gray-100"
            >
              {ex}
            </button>
          ))}
        </div>
        <button
          type="submit"
          disabled={loading || !question.trim()}
          className="rounded-md bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? 'Searching... (first search loads the model)' : 'Search'}
        </button>
      </form>

      {error && <p className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {hits && hits.length === 0 && (
        <p className="mt-4 text-sm text-gray-600">No searchable chunks found. Ingest a document with embeddings first.</p>
      )}

      {hits && hits.length > 0 && (
        <ol className="mt-4 space-y-3">
          {hits.map((hit, i) => (
            <ResultCard key={i} hit={hit} rank={i + 1} />
          ))}
        </ol>
      )}
    </section>
  )
}
