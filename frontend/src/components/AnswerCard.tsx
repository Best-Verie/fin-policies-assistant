import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useT } from '../app/prefs'
import { href } from '../app/router'
import type { Entry, ReportReason } from '../app/useConversation'
import { formatDate, formatPages } from '../i18n/strings'
import { sendFeedback } from '../api/public'
import { INSTITUTION_URLS } from '../i18n/institutions'
import type { Answer, Citation } from '../types'
import { InstitutionBadge, StatusBadge, TypeBadge } from './Badges'
import { AlertIcon, ClockIcon, DocIcon, ErrorIcon, FlagIcon, RefreshIcon, SearchIcon, SimplifyIcon, SplitIcon, ThumbDownIcon, ThumbUpIcon } from './Icons'
import { btn, cx, linkBtn } from './ui'

type Props = {
  entry: Entry
  onRetry: () => void
  onToggleSimple: () => void
  onUpdate: (patch: Partial<Entry>) => void
  onViewSource: (c: Citation) => void
}

function Banner({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="mb-3.5 flex items-start gap-2.5 rounded-xl border border-warn-line bg-warn-bg px-3.5 py-3 text-[15px] leading-normal text-warn">
      <span className="mt-0.5">{icon}</span>
      <div>{children}</div>
    </div>
  )
}

function Skeleton({ widths }: { widths: string[] }) {
  return (
    <div className="flex flex-col gap-2.5" aria-hidden="true">
      {widths.map((w, i) => (
        <span key={i} className="skel block h-3.5 rounded-md bg-surface-2" style={{ width: w }} />
      ))}
    </div>
  )
}

function Loading({ phase }: { phase: Entry['phase'] }) {
  const t = useT()
  const step = (active: boolean, done: boolean, text: string) => (
    <span className={cx('flex items-center gap-2.5', active ? 'font-semibold text-ink' : 'text-muted')}>
      <span
        className={cx(
          'h-2.5 w-2.5 flex-none rounded-full border-2',
          active && 'skel border-primary bg-primary',
          done && 'border-ok bg-ok',
          !active && !done && 'border-line',
        )}
      />
      {text}
    </span>
  )
  return (
    <div className="flex flex-col gap-3.5" role="status">
      <div className="flex flex-col gap-1.5 text-[15px]">
        {step(phase === 'searching', phase === 'writing', t.loading_search)}
        {step(phase === 'writing', false, t.loading_write)}
      </div>
      <Skeleton widths={['92%', '100%', '74%']} />
      <p className="m-0 text-sm text-muted">{t.loading_note}</p>
    </div>
  )
}

function NotFound() {
  const t = useT()
  return (
    <div className="flex items-start gap-3.5">
      <span className="flex h-10.5 w-10.5 flex-none items-center justify-center rounded-xl bg-surface-2 text-muted">
        <SearchIcon />
      </span>
      <div className="min-w-0">
        <h3 className="m-0 mb-1.5 text-lg leading-snug font-bold">{t.not_found}</h3>
        <p className="m-0 text-muted">{t.not_found_help}</p>
        <h4 className="mt-3.5 mb-0 text-sm font-bold tracking-wide text-muted uppercase">{t.where}</h4>
        <ul className="mt-2 flex list-none flex-col gap-2 p-0">
          {(['BNR', 'RRA', 'MINECOFIN', 'CMA'] as const).map((k) => (
            <li key={k} className="flex flex-col leading-snug">
              <a href={INSTITUTION_URLS[k]} target="_blank" rel="noopener noreferrer" className="font-semibold">
                {t.inst[k]} <span className="sr-only">{t.opens_new_tab}</span>
              </a>
              <span className="text-sm text-muted">{t.inst_desc[k]}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function ErrorState({ onRetry, detail }: { onRetry: () => void; detail?: string }) {
  const t = useT()
  return (
    <div className="flex items-start gap-3.5" role="alert">
      <span className="flex h-10.5 w-10.5 flex-none items-center justify-center rounded-xl bg-err-bg text-err">
        <ErrorIcon />
      </span>
      <div className="min-w-0">
        <h3 className="m-0 mb-1.5 text-lg leading-snug font-bold text-err">{t.error_title}</h3>
        <p className="m-0 text-muted">{t.error_body}</p>
        {detail && (
          <p className="mt-1 mb-0 text-sm text-muted" lang="en">
            {detail}
          </p>
        )}
        <button type="button" onClick={onRetry} className={cx(btn.primary, btn.sm, 'mt-3')}>
          <RefreshIcon size={16} />
          {t.retry}
        </button>
      </div>
    </div>
  )
}

/** Splits "text [1] more [2]" into text runs and citation buttons. */
function AnswerText({ answer, onCite }: { answer: Answer; onCite: (id: number) => void }) {
  const t = useT()
  const parts = answer.text.split(/(\[\d+\])/).filter(Boolean)
  return (
    <p lang={answer.language} className="m-0 text-lg leading-[1.75] [overflow-wrap:anywhere]">
      {parts.map((part, i) => {
        const m = part.match(/^\[(\d+)\]$/)
        if (!m) return <span key={i}>{part}</span>
        const id = Number(m[1])
        return (
          <button
            key={i}
            type="button"
            onClick={() => onCite(id)}
            aria-label={`${t.cite_aria} ${id}`}
            className="mx-0.5 inline-flex h-6 min-w-[26px] cursor-pointer items-center justify-center rounded-sm bg-primary-soft px-1.5 align-[2px] text-[13px] leading-none font-bold text-primary hover:bg-primary hover:text-on-primary"
          >
            {id}
          </button>
        )
      })}
    </p>
  )
}

function SourceItem({ c, anchor, highlighted, onView }: { c: Citation; anchor: string; highlighted: boolean; onView: () => void }) {
  const t = useT()
  return (
    <li
      id={anchor}
      className={cx(
        'flex scroll-mt-24 gap-3 rounded-xl border p-3.5 transition-colors',
        highlighted ? 'border-primary bg-hl ring-1 ring-primary' : 'border-line bg-bg',
      )}
    >
      <span className="flex h-7 w-7 flex-none items-center justify-center rounded-lg bg-primary text-sm font-bold text-on-primary" aria-hidden="true">
        {c.id}
      </span>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
        <p className="m-0 leading-snug font-semibold">{c.document_title}</p>
        <div className="flex flex-wrap gap-1.5">
          <InstitutionBadge code={c.institution} />
          <TypeBadge status={c.legal_status} />
          <StatusBadge current={c.is_current} />
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-[13.5px] text-muted">
          <span className="font-semibold text-ink">p. {formatPages(c.pages)}</span>
          <span>
            {t.published}: {formatDate(c.publication_date, t)}
          </span>
          <span>
            {t.effective}: {formatDate(c.effective_date, t)}
          </span>
        </div>
        <button type="button" onClick={onView} className={cx(btn.ghost, btn.sm)} aria-label={`${t.view_source}: ${c.document_title}`}>
          <DocIcon size={16} />
          {t.view_source}
        </button>
      </div>
    </li>
  )
}

function Feedback({ entry, onUpdate }: { entry: Entry; onUpdate: Props['onUpdate'] }) {
  const t = useT()
  const voteCls = (on: boolean) =>
    cx(
      'inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-md border',
      on ? 'border-primary bg-primary-soft text-primary' : 'border-line text-muted hover:bg-surface-2 hover:text-ink',
    )
  const reasons: [ReportReason, string][] = [
    ['wrong', t.r_wrong],
    ['outdated', t.r_outdated],
    ['unsupported', t.r_unsupported],
  ]
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState(false)
  const base = { question: entry.question, answer_text: entry.answer?.text ?? '', language: entry.answer?.language ?? 'en' } as const

  const vote = (v: 'up' | 'down') => {
    if (entry.vote === v) {
      onUpdate({ vote: null })
      return
    }
    // Votes are best-effort: a lost vote isn't worth bothering the reader about.
    sendFeedback({ ...base, kind: v === 'up' ? 'helpful' : 'not_helpful' }).catch(() => undefined)
    onUpdate(v === 'up' ? { vote: 'up' } : { vote: 'down', reportOpen: true, reportSent: false })
  }

  const send = async (e: FormEvent) => {
    e.preventDefault()
    if (!entry.reportChoice) return
    setSending(true)
    setSendError(false)
    try {
      await sendFeedback({ ...base, kind: 'report', reason: entry.reportChoice })
      onUpdate({ reportOpen: false, reportSent: true, reportChoice: null })
    } catch {
      setSendError(true)
    } finally {
      setSending(false)
    }
  }
  return (
    <>
      <div className="mt-4.5 flex flex-wrap items-center gap-x-2 gap-y-1.5 border-t border-line pt-3.5">
        <span className="text-sm text-muted">{t.helpful}</span>
        <button type="button" className={voteCls(entry.vote === 'up')} aria-pressed={entry.vote === 'up'} aria-label={t.yes} onClick={() => vote('up')}>
          <ThumbUpIcon />
        </button>
        <button type="button" className={voteCls(entry.vote === 'down')} aria-pressed={entry.vote === 'down'} aria-label={t.no} onClick={() => vote('down')}>
          <ThumbDownIcon />
        </button>
        <span className="flex-1" />
        <button type="button" className={linkBtn} aria-expanded={entry.reportOpen} onClick={() => onUpdate({ reportOpen: !entry.reportOpen, reportSent: false })}>
          <FlagIcon size={16} />
          {t.report}
        </button>
      </div>
      {entry.vote && (
        <p className="mt-2.5 mb-0 text-sm font-semibold text-ok" role="status">
          {t.thanks_vote}
        </p>
      )}
      {entry.reportOpen && (
        <form className="mt-3 rounded-xl bg-surface-2 px-4 py-3.5" onSubmit={send}>
          <fieldset className="m-0 border-0 p-0">
            <legend className="mb-1.5 p-0 font-semibold">{t.report_title}</legend>
            {reasons.map(([value, text]) => (
              <label key={value} className="flex min-h-10 cursor-pointer items-center gap-2.5 leading-snug">
                <input
                  type="radio"
                  name={`report-${entry.id}`}
                  value={value}
                  checked={entry.reportChoice === value}
                  onChange={() => onUpdate({ reportChoice: value })}
                  className="m-0 h-[18px] w-[18px] flex-none accent-primary"
                />
                <span>{text}</span>
              </label>
            ))}
          </fieldset>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <button type="submit" className={cx(btn.primary, btn.sm)} disabled={!entry.reportChoice || sending}>
              {t.send}
            </button>
            <button type="button" className={cx(btn.ghost, btn.sm)} onClick={() => onUpdate({ reportOpen: false, reportChoice: null })}>
              {t.cancel}
            </button>
          </div>
          {sendError && (
            <p className="mt-2 mb-0 text-sm text-err" role="alert">
              {t.error_body}
            </p>
          )}
        </form>
      )}
      {entry.reportSent && (
        <p className="mt-2.5 mb-0 text-sm font-semibold text-ok" role="status">
          {t.report_thanks}
        </p>
      )}
    </>
  )
}

function Answered({ entry, onToggleSimple, onUpdate, onViewSource }: Omit<Props, 'onRetry'>) {
  const t = useT()
  const answer = entry.answer as Answer
  const [highlight, setHighlight] = useState<number | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const anchor = (id: number) => `src-${entry.id}-${id}`
  const onCite = (id: number) => {
    document.getElementById(anchor(id))?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setHighlight(id)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setHighlight(null), 2600)
  }

  const newerId = answer.citations.find((c) => !c.is_current && c.replaced_by)?.replaced_by

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="border-l-4 border-primary pl-2 text-[12.5px] font-extrabold tracking-wider text-ink uppercase">{t.answer}</span>
        <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-semibold text-muted">{t.langs[answer.language]}</span>
      </div>

      {answer.warnings.includes('relies_on_proposal') && (
        <Banner icon={<AlertIcon />}>
          <p className="m-0">{t.warn_proposal}</p>
        </Banner>
      )}
      {answer.warnings.includes('relies_on_outdated') && (
        <Banner icon={<ClockIcon />}>
          <p className="m-0">{t.warn_outdated}</p>
          {newerId && (
            <a href={href(`/documents/${newerId}`)} className="mt-1 inline-block font-semibold text-warn underline underline-offset-[3px] hover:text-warn">
              {t.see_newer}
            </a>
          )}
        </Banner>
      )}
      {answer.warnings.includes('conflicting_sources') && (
        <Banner icon={<SplitIcon />}>
          <p className="m-0">
            <strong>{t.warn_conflict}</strong> {t.conflict_note}
          </p>
        </Banner>
      )}

      {entry.simplifying ? (
        <div className="flex flex-col gap-3" role="status">
          <p className="m-0 text-sm text-muted">{t.simplifying}</p>
          <Skeleton widths={['88%', '64%']} />
        </div>
      ) : (
        <AnswerText answer={answer} onCite={onCite} />
      )}

      {/* Rewriting needs an LLM, so passage-only answers can't be simplified. */}
      {answer.mode !== 'passages' && (
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={onToggleSimple} disabled={entry.simplifying} className={cx(btn.soft, btn.sm)}>
            <SimplifyIcon size={16} />
            {entry.simple ? t.original : t.simpler}
          </button>
        </div>
      )}

      <section className="mt-5.5 border-t border-line pt-4" aria-label={t.sources}>
        <h3 className="m-0 flex items-center gap-2 text-[15px] font-bold">
          {t.sources}
          <span className="rounded-full bg-surface-2 px-2.5 py-px text-xs text-muted">{answer.citations.length}</span>
        </h3>
        <ol className="mt-3 flex list-none flex-col gap-2.5 p-0">
          {answer.citations.map((c) => (
            <SourceItem key={c.id} c={c} anchor={anchor(c.id)} highlighted={highlight === c.id} onView={() => onViewSource(c)} />
          ))}
        </ol>
      </section>

      <Feedback entry={entry} onUpdate={onUpdate} />
    </>
  )
}

export default function AnswerCard(props: Props) {
  const { entry } = props
  let body: ReactNode
  if (entry.status === 'loading') body = <Loading phase={entry.phase} />
  else if (entry.status === 'error') body = <ErrorState onRetry={props.onRetry} detail={entry.errorMessage} />
  else if (entry.answer?.status === 'insufficient_evidence') body = <NotFound />
  else if (entry.answer?.status === 'error') body = <ErrorState onRetry={props.onRetry} />
  else body = <Answered {...props} />
  return <div className="rounded-lg border-[1.5px] border-ink/15 bg-surface px-4 py-4.5 shadow-[4px_4px_0_var(--line)] sm:px-6.5 sm:py-6">{body}</div>
}
