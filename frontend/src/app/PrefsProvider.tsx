import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Language } from '../types'
import { PrefsContext, readStored, writeStored } from './prefs'

const LANGS: Language[] = ['en', 'fr', 'rw']

function initialLang(): Language {
  const stored = readStored('pa-lang')
  return LANGS.includes(stored as Language) ? (stored as Language) : 'en'
}

function initialDark(): boolean {
  const stored = readStored('pa-theme')
  if (stored === 'dark') return true
  if (stored === 'light') return false
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches
}

export default function PrefsProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>(initialLang)
  const [dark, setDark] = useState<boolean>(initialDark)

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
  }, [dark])

  const value = useMemo(
    () => ({
      lang,
      setLang: (next: Language) => {
        setLangState(next)
        writeStored('pa-lang', next)
      },
      dark,
      toggleDark: () =>
        setDark((d) => {
          writeStored('pa-theme', d ? 'light' : 'dark')
          return !d
        }),
    }),
    [lang, dark],
  )

  return <PrefsContext value={value}>{children}</PrefsContext>
}
