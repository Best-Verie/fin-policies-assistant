import { useCallback, useEffect, useState } from 'react'

export type FetchState<T> = {
  data: T | null
  error: Error | null
  loading: boolean
  reload: () => void
}

type Result<T> = { key: string; data: T | null; error: Error | null }

/** Load data once per `key`, with loading and error states and a reload. */
export function useFetch<T>(key: string, load: (signal: AbortSignal) => Promise<T>): FetchState<T> {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<Result<T> | null>(null)
  const requestKey = `${key}#${attempt}`

  useEffect(() => {
    const controller = new AbortController()
    load(controller.signal)
      .then((data) => setResult({ key: requestKey, data, error: null }))
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return
        setResult({ key: requestKey, data: null, error: err instanceof Error ? err : new Error(String(err)) })
      })
    return () => controller.abort()
    // `load` is recreated each render on purpose; `requestKey` says when to fetch again.
  }, [requestKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const reload = useCallback(() => setAttempt((n) => n + 1), [])
  // Loading is derived: the latest result belongs to an older request.
  const loading = result?.key !== requestKey
  return { data: result?.data ?? null, error: loading ? null : (result?.error ?? null), loading, reload }
}
