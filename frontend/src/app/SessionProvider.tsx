import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import * as adminApi from '../api/admin'
import type { TeamMember } from '../types'
import { SessionContext } from './session'

// sessionStorage: the login lasts for this browser tab only, which is safer
// on shared computers than localStorage.
const KEY = 'pa-admin-token'

function readToken(): string | null {
  try {
    return window.sessionStorage.getItem(KEY)
  } catch {
    return null
  }
}

function writeToken(token: string | null): void {
  try {
    if (token) window.sessionStorage.setItem(KEY, token)
    else window.sessionStorage.removeItem(KEY)
  } catch {
    // storage blocked: the session just won't survive a reload
  }
}

export default function SessionProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(readToken)
  const [user, setUser] = useState<TeamMember | null>(null)
  const [checking, setChecking] = useState<boolean>(() => readToken() !== null)

  useEffect(() => {
    const stored = readToken()
    if (!stored) return
    adminApi
      .me(stored)
      .then(setUser)
      .catch(() => {
        writeToken(null)
        setToken(null)
      })
      .finally(() => setChecking(false))
  }, [])

  const setSession = useCallback((t: string, u: TeamMember) => {
    writeToken(t)
    setToken(t)
    setUser(u)
  }, [])

  const expire = useCallback(() => {
    writeToken(null)
    setToken(null)
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({
      token,
      user,
      checking,
      setSession,
      expire,
      signIn: async (email: string, password: string) => {
        const s = await adminApi.login(email, password)
        setSession(s.token, s.user)
      },
      signOut: async () => {
        if (token) await adminApi.logout(token).catch(() => undefined)
        expire()
      },
    }),
    [token, user, checking, setSession, expire],
  )

  return <SessionContext value={value}>{children}</SessionContext>
}
