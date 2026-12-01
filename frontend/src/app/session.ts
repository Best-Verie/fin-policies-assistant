import { createContext, useContext } from 'react'
import type { TeamMember } from '../types'

export type SessionState = {
  token: string | null
  user: TeamMember | null
  /** True while a stored token is being checked on page load. */
  checking: boolean
  signIn: (email: string, password: string) => Promise<void>
  /** Used after accepting an invite, which signs the person in directly. */
  setSession: (token: string, user: TeamMember) => void
  signOut: () => Promise<void>
  /** Call when the API says the session expired (HTTP 401). */
  expire: () => void
}

export const SessionContext = createContext<SessionState | null>(null)

export function useSession(): SessionState {
  const s = useContext(SessionContext)
  if (!s) throw new Error('useSession must be used inside SessionProvider')
  return s
}
