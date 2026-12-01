import { useCallback } from 'react'
import { ApiError } from '../api/client'
import { useSession } from './session'

/** Runs an admin API call with the current token; a 401 signs the user out. */
export function useAdminCall() {
  const { token, expire } = useSession()
  return useCallback(
    async <T,>(fn: (token: string) => Promise<T>): Promise<T> => {
      if (!token) throw new ApiError(401, 'Sign in required')
      try {
        return await fn(token)
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) expire()
        throw err
      }
    },
    [token, expire],
  )
}

export function errorText(err: unknown): string {
  return err instanceof Error ? err.message : 'Something went wrong'
}
