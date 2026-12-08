import { createContext, useContext } from 'react'
import { STRINGS, type Strings } from '../i18n/strings'
import type { Language } from '../types'

export type Prefs = {
  lang: Language
  setLang: (lang: Language) => void
  dark: boolean
  toggleDark: () => void
}

export const PrefsContext = createContext<Prefs | null>(null)

export function usePrefs(): Prefs {
  const prefs = useContext(PrefsContext)
  if (!prefs) throw new Error('usePrefs must be used inside PrefsProvider')
  return prefs
}

export function useT(): Strings {
  return STRINGS[usePrefs().lang]
}

export function readStored(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

export function writeStored(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Storage blocked (private mode, etc.): the preference just won't persist.
  }
}
