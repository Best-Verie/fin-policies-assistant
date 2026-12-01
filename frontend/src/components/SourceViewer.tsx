import { useEffect, useRef, type KeyboardEvent } from 'react'
import { useT } from '../app/prefs'
import { href } from '../app/router'
import { formatDate, formatPages } from '../i18n/strings'
import { getDocument } from '../mock/documents'
import type { Citation } from '../types'
import { InstitutionBadge, StatusBadge, TypeBadge } from './Badges'
import { ClockIcon, CloseIcon, ExternalIcon } from './Icons'
import { btn, cx, iconBtn } from './ui'

/** Side panel on desktop, full-screen sheet on phones. */
export default function SourceViewer({ citation, onClose }: { citation: Citation; onClose: () => void }) {
  const t = useT()
  const closeRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const doc = getDocument(citation.doc_id)
  const newer = getDocument(doc?.replaced_by)

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()
    return () => {
      document.body.style.overflow = prevOverflow
      opener?.focus?.()
    }
  }, [])

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onClose()
      return
    }
    if (e.key !== 'Tab' || !panelRef.current) return
    // Keep keyboard focus inside the dialog.
    const focusable = panelRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  const meta: [string, string, boolean?][] = [
    [t.institution, t.inst[citation.institution] ?? citation.institution, true],
    [t.published, formatDate(citation.publication_date, t)],
    [t.effective, formatDate(citation.effective_date, t)],
    [t.orig_lang, doc ? doc.original_languages.map((l) => t.langs[l]).join(', ') : '—'],
    [t.passage_lang, t.langs[citation.language]],
  ]

  return (
    <>
      <button type="button" tabIndex={-1} aria-label={t.close} onClick={onClose} className="fixed inset-0 z-40 cursor-pointer border-0 bg-black/50 p-0" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="viewer-title"
        onKeyDown={onKeyDown}
        className="fixed inset-0 z-50 flex flex-col bg-surface text-ink md:left-auto md:w-[min(480px,100%)] md:border-l md:border-line md:shadow-2xl"
      >
        <div className="flex min-h-15 items-center justify-between border-b border-line py-2 pr-2 pl-5">
          <span className="text-[12.5px] font-bold tracking-wider text-muted uppercase">
            {t.view_source} · [{citation.id}]
          </span>
          <button ref={closeRef} type="button" onClick={onClose} className={iconBtn} aria-label={t.close}>
            <CloseIcon />
          </button>
        </div>
        <div className="flex flex-1 flex-col gap-4 overflow-auto p-5">
          <div className="flex flex-wrap gap-1.5">
            <InstitutionBadge code={citation.institution} />
            <TypeBadge status={citation.legal_status} />
            <StatusBadge current={citation.is_current} />
          </div>
          <h2 id="viewer-title" className="m-0 text-[21px] leading-snug font-bold">
            {citation.document_title}
          </h2>
          {!citation.is_current && (
            <div className="flex items-start gap-2.5 rounded-xl border border-warn-line bg-warn-bg px-3.5 py-3 text-[15px] text-warn">
              <ClockIcon className="mt-0.5" />
              <div>
                <p className="m-0">{t.warn_outdated}</p>
                {newer && (
                  <a href={href(`/documents/${newer.id}`)} onClick={onClose} className="mt-1 inline-block font-semibold text-warn underline underline-offset-[3px] hover:text-warn">
                    {t.see_newer}: {newer.title}
                  </a>
                )}
              </div>
            </div>
          )}
          <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-3">
            {meta.map(([k, v, full]) => (
              <div key={k} className={cx('min-w-0', full && 'col-span-2')}>
                <dt className="text-[12.5px] font-semibold text-muted">{k}</dt>
                <dd className="m-0 text-[15px] [overflow-wrap:anywhere]">{v}</dd>
              </div>
            ))}
          </dl>
          <section className="overflow-hidden rounded-xl border border-line">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-surface-2 px-3.5 py-2.5 text-sm">
              <h3 className="m-0 text-sm font-bold">{t.cited_passage}</h3>
              <span className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-[13px] font-bold">
                {t.page} {formatPages(citation.pages)}
              </span>
            </div>
            <blockquote lang={citation.language} className="m-0 p-4 font-serif text-[16.5px] leading-[1.75]">
              <span className="text-muted">… </span>
              <mark className="rounded-sm bg-mark px-0.5 text-inherit">{citation.excerpt}</mark>
              <span className="text-muted"> …</span>
            </blockquote>
          </section>
        </div>
        {citation.source_url && (
          <div className="border-t border-line px-5 pt-3.5 pb-4">
            <a href={citation.source_url} target="_blank" rel="noopener noreferrer" className={cx(btn.primary, btn.lg, 'w-full justify-center text-center')}>
              {t.open_original}
              <ExternalIcon size={16} />
              <span className="sr-only">{t.opens_new_tab}</span>
            </a>
          </div>
        )}
      </div>
    </>
  )
}
