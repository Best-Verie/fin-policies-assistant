import { useId } from 'react'
import { usePrefs, useT } from '../app/prefs'
import type { Language } from '../types'
import { ChevronDownIcon, GlobeIcon, MoonIcon, SunIcon } from './Icons'
import { iconBtn } from './ui'

export function LanguageSelect() {
  const { lang, setLang } = usePrefs()
  const t = useT()
  const id = useId()
  return (
    <div className="relative flex items-center">
      <label htmlFor={id} className="sr-only">
        {t.lang_label}
      </label>
      <GlobeIcon size={16} className="pointer-events-none absolute left-2.5 text-muted" />
      <select
        id={id}
        value={lang}
        onChange={(e) => setLang(e.target.value as Language)}
        className="h-11 max-w-[156px] cursor-pointer appearance-none rounded-[10px] border border-line bg-surface-2 pr-7 pl-[34px] text-sm font-semibold text-ink"
      >
        <option value="en">English</option>
        <option value="fr">Français</option>
        <option value="rw">Kinyarwanda</option>
      </select>
      <ChevronDownIcon size={16} className="pointer-events-none absolute right-2 text-muted" />
    </div>
  )
}

export function ThemeToggle() {
  const { dark, toggleDark } = usePrefs()
  const t = useT()
  return (
    <button type="button" onClick={toggleDark} className={iconBtn} aria-label={dark ? t.theme_light : t.theme_dark}>
      {dark ? <SunIcon /> : <MoonIcon />}
    </button>
  )
}

export function SkipLink() {
  const t = useT()
  return (
    <a
      href="#main"
      onClick={(e) => {
        e.preventDefault()
        document.getElementById('main')?.focus()
      }}
      className="sr-only z-50 rounded-lg bg-primary px-4 py-2 font-semibold text-on-primary focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
    >
      {t.skip}
    </a>
  )
}
