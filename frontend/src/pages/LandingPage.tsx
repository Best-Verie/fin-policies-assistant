import { useT } from '../app/prefs'
import { href } from '../app/router'
import { Badge, InstitutionBadge } from '../components/Badges'
import { Brand } from '../components/AppShell'
import { LanguageSelect, SkipLink, ThemeToggle } from '../components/Controls'
import { ArrowRightIcon, BookIcon, BriefcaseIcon, CheckIcon, ClockIcon, InfoIcon, ShopIcon, UserIcon } from '../components/Icons'
import { btn, cx, wrapWide } from '../components/ui'

const WHO_ICONS = [UserIcon, ShopIcon, BookIcon, BriefcaseIcon]

function scrollToSection(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

export default function LandingPage() {
  const t = useT()
  const sectionLink = 'flex min-h-11 cursor-pointer items-center rounded-[10px] px-3 py-2 text-[15px] font-semibold text-muted hover:bg-surface-2 hover:text-ink'

  return (
    <div className="flex min-h-screen flex-col bg-bg text-ink">
      <SkipLink />
      <header className="sticky top-0 z-30 border-b border-line bg-surface">
        <div className={cx(wrapWide, 'flex min-h-16 items-center gap-2')}>
          <Brand showSub={false} />
          <nav aria-label={t.lp_nav_label} className="ml-4 hidden gap-1 lg:flex">
            <button type="button" className={sectionLink} onClick={() => scrollToSection('how')}>
              {t.lp_how}
            </button>
            <button type="button" className={sectionLink} onClick={() => scrollToSection('sources')}>
              {t.lp_sources}
            </button>
            <button type="button" className={sectionLink} onClick={() => scrollToSection('limits')}>
              {t.lp_limits_nav}
            </button>
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <LanguageSelect />
            <ThemeToggle />
            <a href={href('/ask')} className={cx(btn.primary, btn.sm, 'ml-1 hidden sm:inline-flex')}>
              {t.lp_cta}
            </a>
          </div>
        </div>
      </header>

      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        <section className="py-10 lg:py-20">
          <div className={cx(wrapWide, 'grid items-center gap-9 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-14')}>
            <div>
              <p className="m-0 inline-flex flex-wrap gap-x-2.5 rounded-full bg-primary-soft px-3 py-1.5 text-[13.5px] font-semibold text-primary">{t.lp_eyebrow}</p>
              <h1 className="mt-4.5 mb-0 text-[clamp(32px,6.2vw,54px)] leading-[1.08] font-extrabold tracking-tight">{t.lp_h1}</h1>
              <p className="mt-4.5 mb-0 max-w-[560px] text-lg leading-relaxed text-muted">{t.lp_sub}</p>
              <div className="mt-6.5 flex flex-wrap gap-2.5">
                <a href={href('/ask')} className={cx(btn.primary, btn.lg)}>
                  {t.lp_cta}
                  <ArrowRightIcon size={16} strokeWidth={2.2} />
                </a>
                <a href={href('/documents')} className={cx(btn.ghost, btn.lg, 'bg-surface')}>
                  {t.lp_cta2}
                </a>
              </div>
              <p className="mt-4 mb-0 flex max-w-[520px] items-start gap-2 text-sm leading-snug text-muted">
                <InfoIcon size={16} className="mt-px" />
                <span>{t.disclaimer}</span>
              </p>
            </div>

            <figure className="m-0 rounded-[18px] border border-line bg-surface p-4.5 shadow-[0_18px_40px_-24px_rgba(10,40,48,0.35)] sm:p-5.5" aria-label={t.lp_preview_label}>
              <p className="m-0 ml-auto max-w-[86%] rounded-[14px_14px_4px_14px] bg-primary-soft px-3.5 py-2 text-[15px] font-medium">
                <span className="block text-[11.5px] font-bold tracking-wider text-primary uppercase">{t.you}</span>
                {t.lp_preview_q}
              </p>
              <div className="mt-3.5 rounded-[14px] border border-line bg-bg p-4">
                <p className="m-0 text-xs font-bold tracking-wider text-muted uppercase">{t.answer}</p>
                <p className="mt-2 mb-0 text-[16.5px] leading-[1.7]">
                  {t.lp_preview_a1} <span className="mx-0.5 inline-flex h-5.5 min-w-6 items-center justify-center rounded-[7px] bg-primary-soft px-1.5 align-[2px] text-[12.5px] leading-none font-bold text-primary">1</span>{' '}
                  {t.lp_preview_a2} <span className="mx-0.5 inline-flex h-5.5 min-w-6 items-center justify-center rounded-[7px] bg-primary-soft px-1.5 align-[2px] text-[12.5px] leading-none font-bold text-primary">1</span>
                </p>
                <div className="mt-3.5 flex gap-2.5 border-t border-line pt-3">
                  <span className="flex h-6.5 w-6.5 flex-none items-center justify-center rounded-lg bg-primary text-[13px] font-bold text-on-primary" aria-hidden="true">
                    1
                  </span>
                  <div>
                    <p className="m-0 text-[14.5px] leading-snug font-semibold">Regulation on Anti-Money Laundering and Customer Due Diligence</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <InstitutionBadge code="BNR" />
                      <Badge tone="neutral">{t.types.regulation}</Badge>
                      <Badge tone="ok">
                        <CheckIcon size={14} strokeWidth={2.4} />
                        {t.current}
                      </Badge>
                    </div>
                    <p className="mt-1.5 mb-0 text-[13px] text-muted">
                      p. 12–13 · {t.published}: 15 {t.months[0]} 2023
                    </p>
                  </div>
                </div>
              </div>
            </figure>
          </div>
        </section>

        <section className="border-y border-line bg-surface py-7" aria-labelledby="langs-title">
          <div className={cx(wrapWide, 'grid items-center gap-4.5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]')}>
            <div>
              <h2 id="langs-title" className="m-0 text-[21px] leading-snug font-bold">
                {t.lp_langs_title}
              </h2>
              <p className="mt-1 mb-0 text-[15px] text-muted">{t.lp_langs_sub}</p>
            </div>
            <div className="grid gap-2.5 md:grid-cols-3">
              {(
                [
                  ['en', 'What documents do I need to open a bank account?'],
                  ['fr', 'Quel est le capital minimum pour une banque ?'],
                  ['rw', 'Ni iyihe misoro isabwa ubucuruzi buto?'],
                ] as const
              ).map(([code, q]) => (
                <p key={code} className="m-0 flex items-start gap-2.5 rounded-xl border border-line bg-bg px-3.5 py-3 text-[15px] leading-snug">
                  <span className="mt-0.5 flex-none rounded-md bg-surface-2 px-1.5 py-0.5 text-[11px] font-bold text-muted">{code.toUpperCase()}</span>
                  <span lang={code}>{q}</span>
                </p>
              ))}
            </div>
          </div>
        </section>

        <section className="py-14 lg:py-20" aria-labelledby="who-title">
          <div className={wrapWide}>
            <h2 id="who-title" className="m-0 max-w-[640px] text-[clamp(26px,4vw,36px)] leading-tight font-extrabold tracking-tight">
              {t.lp_who_title}
            </h2>
            <div className="mt-7 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              {t.lp_who.map(([h, p], i) => {
                const Icon = WHO_ICONS[i]
                return (
                  <article key={h} className="rounded-2xl border border-line bg-surface p-5">
                    <span className="flex h-10.5 w-10.5 items-center justify-center rounded-xl bg-primary-soft text-primary">
                      <Icon />
                    </span>
                    <h3 className="mt-3.5 mb-0 text-[17px] leading-snug font-bold">{h}</h3>
                    <p className="mt-1.5 mb-0 text-[15px] text-muted">{p}</p>
                  </article>
                )
              })}
            </div>
          </div>
        </section>

        <section id="how" className="scroll-mt-16 border-y border-line bg-surface py-14 lg:py-20" aria-labelledby="how-title">
          <div className={wrapWide}>
            <h2 id="how-title" className="m-0 text-[clamp(26px,4vw,36px)] leading-tight font-extrabold tracking-tight">
              {t.lp_how_title}
            </h2>
            <ol className="mt-7 grid list-none gap-3.5 p-0 lg:grid-cols-3">
              {t.lp_steps.map(([h, p], i) => (
                <li key={h} className="flex items-start gap-3.5 rounded-2xl border border-line bg-bg p-5">
                  <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-primary font-extrabold text-on-primary" aria-hidden="true">
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="m-0 text-[17px] leading-snug font-bold">{h}</h3>
                    <p className="mt-1 mb-0 text-[15px] text-muted">{p}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="sources" className="scroll-mt-16 py-14 lg:py-20" aria-labelledby="src-title">
          <div className={wrapWide}>
            <div className="max-w-[640px]">
              <h2 id="src-title" className="m-0 text-[clamp(26px,4vw,36px)] leading-tight font-extrabold tracking-tight">
                {t.lp_sources_title}
              </h2>
              <p className="mt-2.5 mb-0 text-[17px] text-muted">{t.lp_sources_sub}</p>
            </div>
            <div className="mt-7 grid gap-7 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-10">
              <ul className="m-0 grid list-none gap-2.5 p-0 sm:grid-cols-2">
                {(['BNR', 'MINECOFIN', 'RRA', 'CMA'] as const).map((k) => (
                  <li key={k} className="rounded-[14px] border border-line bg-surface p-4">
                    <p className="m-0 text-lg font-extrabold tracking-wide text-primary">{k}</p>
                    <p className="mt-0.5 mb-0 text-[14.5px] leading-snug font-semibold">{t.inst_short[k]}</p>
                    <p className="mt-1 mb-0 text-sm text-muted">{t.inst_desc[k]}</p>
                  </li>
                ))}
              </ul>
              <div className="rounded-2xl border border-line bg-surface p-5">
                <h3 className="m-0 text-[17px] font-bold">{t.lp_status_title}</h3>
                <ul className="mt-3.5 flex list-none flex-col gap-3.5 p-0">
                  <li className="flex flex-col items-start gap-1.5">
                    <Badge tone="ok">
                      <CheckIcon size={14} strokeWidth={2.4} />
                      {t.current}
                    </Badge>
                    <p className="m-0 text-[15px] text-muted">{t.lp_current_p}</p>
                  </li>
                  <li className="flex flex-col items-start gap-1.5">
                    <Badge tone="warn">{t.types.proposal}</Badge>
                    <p className="m-0 text-[15px] text-muted">{t.lp_proposal_p}</p>
                  </li>
                  <li className="flex flex-col items-start gap-1.5">
                    <Badge tone="warn">
                      <ClockIcon size={14} strokeWidth={2.2} />
                      {t.outdated}
                    </Badge>
                    <p className="m-0 text-[15px] text-muted">{t.lp_outdated_p}</p>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section id="limits" className="scroll-mt-16 border-y border-line bg-surface py-14 lg:py-20" aria-labelledby="lim-title">
          <div className={wrapWide}>
            <h2 id="lim-title" className="m-0 text-[clamp(26px,4vw,36px)] leading-tight font-extrabold tracking-tight">
              {t.lp_limits_title}
            </h2>
            <ul className="mt-6 grid list-none gap-3 p-0 lg:grid-cols-3">
              {t.lp_limits.map((l) => (
                <li key={l} className="flex items-start gap-3 rounded-[14px] border border-line bg-bg p-4.5 text-[15.5px] leading-normal">
                  <InfoIcon className="mt-0.5 text-muted" />
                  <span>{l}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="bg-deep py-14 text-on-deep" aria-labelledby="final-title">
          <div className={cx(wrapWide, 'flex flex-wrap items-center justify-between gap-5')}>
            <div>
              <h2 id="final-title" className="m-0 max-w-[620px] text-[clamp(24px,4vw,34px)] leading-tight font-extrabold">
                {t.lp_final_title}
              </h2>
              <p className="mt-2 mb-0 max-w-[560px] opacity-85">{t.lp_final_sub}</p>
            </div>
            <a href={href('/ask')} className={cx(btn.lg, 'inline-flex items-center gap-2 rounded-[11px] bg-on-deep font-semibold text-deep no-underline hover:bg-white hover:text-deep')}>
              {t.lp_cta}
              <ArrowRightIcon size={16} strokeWidth={2.2} />
            </a>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-surface py-5 text-[13.5px] text-muted">
        <div className={cx(wrapWide, 'flex flex-wrap justify-between gap-x-5 gap-y-2')}>
          <p className="m-0">{t.disclaimer}</p>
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
    </div>
  )
}
