import { useState, type ReactNode } from 'react'
import { useT } from '../app/prefs'
import { href, type Route } from '../app/router'
import { LanguageSelect, SkipLink, ThemeToggle } from './Controls'
import { CloseIcon, LogoIcon, MenuIcon } from './Icons'
import { cx, iconBtn, wrapWide } from './ui'

type NavKey = 'ask' | 'documents' | 'about'

function activeNav(route: Route): NavKey | null {
  if (route.name === 'ask') return 'ask'
  if (route.name === 'documents' || route.name === 'document') return 'documents'
  if (route.name === 'about') return 'about'
  return null
}

export function Brand({ showSub = true }: { showSub?: boolean }) {
  const t = useT()
  return (
    <a href={href('/')} className="-ml-1 flex min-h-11 items-center gap-2.5 rounded-[10px] p-1 text-ink no-underline hover:text-ink" aria-label={t.brand}>
      <span className="flex h-9 w-9 flex-none items-center justify-center rounded-[10px] bg-primary text-on-primary">
        <LogoIcon />
      </span>
      <span className="hidden flex-col leading-tight min-[430px]:flex">
        <span className="text-[15.5px] font-bold">{t.brand}</span>
        {showSub && <span className="text-[12.5px] text-muted">{t.brand_sub}</span>}
      </span>
    </a>
  )
}

function Header({ route }: { route: Route }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const active = activeNav(route)
  const items: [NavKey, string, string][] = [
    ['ask', t.nav_ask, '/ask'],
    ['documents', t.nav_docs, '/documents'],
    ['about', t.nav_about, '/about'],
  ]
  const linkCls = (key: NavKey) =>
    cx(
      'flex min-h-11 items-center rounded-[10px] px-3.5 py-2 text-[15px] font-semibold no-underline',
      active === key ? 'bg-primary-soft text-primary hover:text-primary' : 'text-muted hover:bg-surface-2 hover:text-ink',
    )
  const links = items.map(([key, label, path]) => (
    <a key={key} href={href(path)} className={linkCls(key)} aria-current={active === key ? 'page' : undefined} onClick={() => setOpen(false)}>
      {label}
    </a>
  ))

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface">
      <div className={cx(wrapWide, 'flex min-h-16 items-center gap-2')}>
        <Brand />
        <nav aria-label={t.main_nav} className="ml-4 hidden gap-1 md:flex">
          {links}
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <LanguageSelect />
          <ThemeToggle />
          <button
            type="button"
            className={cx(iconBtn, 'md:hidden')}
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={t.menu}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <CloseIcon /> : <MenuIcon />}
          </button>
        </div>
      </div>
      {open && (
        <nav id="mobile-nav" aria-label={t.main_nav} className="flex flex-col gap-0.5 border-t border-line px-3 pt-1.5 pb-3 md:hidden">
          {links}
        </nav>
      )}
    </header>
  )
}

function Footer() {
  const t = useT()
  return (
    <footer className="border-t border-line bg-surface py-4 text-[13.5px] text-muted">
      <div className={cx(wrapWide, 'flex flex-wrap items-center justify-between gap-x-5 gap-y-1.5')}>
        <p className="m-0">{t.footer_proto}</p>
        <div className="flex gap-4">
          <a href={href('/about')} className="text-muted hover:text-ink">
            {t.nav_about}
          </a>
          <a href={href('/admin')} className="text-muted hover:text-ink">
            {t.admin}
          </a>
        </div>
      </div>
    </footer>
  )
}

export default function AppShell({ route, children }: { route: Route; children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-bg text-ink">
      <SkipLink />
      <Header route={route} />
      <main id="main" tabIndex={-1} className="flex-1 pt-5 pb-7 outline-none">
        {children}
      </main>
      <Footer />
    </div>
  )
}
