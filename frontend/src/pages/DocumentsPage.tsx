import { useMemo, useState } from 'react'
import { getDocument, listDocuments } from '../api/public'
import { useT } from '../app/prefs'
import { href } from '../app/router'
import { useFetch } from '../app/useFetch'
import { InstitutionBadge, StatusBadge, TypeBadge } from '../components/Badges'
import { ArrowLeftIcon, ClockIcon, ExternalIcon, RefreshIcon, SearchIcon } from '../components/Icons'
import { btn, card, cx, field, input, label, linkBtn, wrapWide } from '../components/ui'
import { formatDate } from '../i18n/strings'
import type { Language, LegalStatus } from '../types'

const TYPES: LegalStatus[] = ['law', 'regulation', 'policy', 'guideline', 'proposal', 'explanatory']
const LANGS: Language[] = ['en', 'fr', 'rw']

function LoadError({ onRetry }: { onRetry: () => void }) {
  const t = useT()
  return (
    <div className="mt-4 rounded-xl border border-dashed border-line px-4 py-8 text-center" role="alert">
      <p className="m-0 text-muted">{t.load_error}</p>
      <button type="button" className={cx(btn.ghost, btn.sm, 'mt-3')} onClick={onRetry}>
        <RefreshIcon size={16} />
        {t.retry}
      </button>
    </div>
  )
}

export function DocumentsPage() {
  const t = useT()
  const [q, setQ] = useState('')
  const [inst, setInst] = useState('')
  const [type, setType] = useState('')
  const [lang, setLang] = useState('')
  const [status, setStatus] = useState('')
  const { data, error, loading, reload } = useFetch('documents', (signal) => listDocuments(signal))
  const all = useMemo(() => data ?? [], [data])
  const institutions = useMemo(() => [...new Set(all.map((d) => d.institution))].sort(), [all])

  const docs = useMemo(() => {
    const query = q.trim().toLowerCase()
    return all.filter(
      (d) =>
        (!query || d.title.toLowerCase().includes(query)) &&
        (!inst || d.institution === inst) &&
        (!type || d.legal_status === type) &&
        (!lang || d.original_languages.includes(lang as Language)) &&
        (!status || (status === 'current') === d.is_current),
    )
  }, [all, q, inst, type, lang, status])

  const active = Boolean(q || inst || type || lang || status)
  const clear = () => {
    setQ('')
    setInst('')
    setType('')
    setLang('')
    setStatus('')
  }

  const selectCls = cx(input, 'cursor-pointer')

  return (
    <div className={wrapWide}>
      <h1 className="m-0 text-[clamp(25px,4.4vw,34px)] leading-tight font-extrabold tracking-tight">{t.docs_title}</h1>
      <p className="mt-2 mb-0 max-w-[660px] text-[16.5px] text-muted">{t.docs_sub}</p>

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-[minmax(0,2fr)_repeat(4,minmax(0,1fr))]">
        <div className={cx(field, 'col-span-2 lg:col-span-1')}>
          <label htmlFor="doc-q" className={label}>
            {t.search_docs}
          </label>
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute top-3 left-3 text-muted" />
            <input id="doc-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} className={cx(input, 'pl-10')} />
          </div>
        </div>
        <div className={field}>
          <label htmlFor="f-inst" className={label}>
            {t.institution}
          </label>
          <select id="f-inst" value={inst} onChange={(e) => setInst(e.target.value)} className={selectCls}>
            <option value="">{t.all}</option>
            {institutions.map((i) => (
              <option key={i} value={i}>
                {i}
              </option>
            ))}
          </select>
        </div>
        <div className={field}>
          <label htmlFor="f-type" className={label}>
            {t.type}
          </label>
          <select id="f-type" value={type} onChange={(e) => setType(e.target.value)} className={selectCls}>
            <option value="">{t.all}</option>
            {TYPES.map((k) => (
              <option key={k} value={k}>
                {t.types[k]}
              </option>
            ))}
          </select>
        </div>
        <div className={field}>
          <label htmlFor="f-lang" className={label}>
            {t.language}
          </label>
          <select id="f-lang" value={lang} onChange={(e) => setLang(e.target.value)} className={selectCls}>
            <option value="">{t.all}</option>
            {LANGS.map((l) => (
              <option key={l} value={l}>
                {t.langs[l]}
              </option>
            ))}
          </select>
        </div>
        <div className={field}>
          <label htmlFor="f-status" className={label}>
            {t.status}
          </label>
          <select id="f-status" value={status} onChange={(e) => setStatus(e.target.value)} className={selectCls}>
            <option value="">{t.all}</option>
            <option value="current">{t.current}</option>
            <option value="outdated">{t.outdated}</option>
          </select>
        </div>
      </div>

      <div className="mt-4.5 mb-2.5 flex min-h-10 flex-wrap items-center justify-between gap-2 text-sm text-muted">
        <p className="m-0" role="status">
          {loading ? t.loading : `${docs.length} ${t.results}`}
        </p>
        {active && (
          <button type="button" className={linkBtn} onClick={clear}>
            {t.clear}
          </button>
        )}
      </div>

      {error ? (
        <LoadError onRetry={reload} />
      ) : loading ? (
        <div className="flex flex-col gap-2.5" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <span key={i} className="skel block h-24 rounded-xl bg-surface-2" />
          ))}
        </div>
      ) : docs.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-muted">{all.length === 0 ? t.no_docs_yet : t.no_docs}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
          {docs.map((d) => (
            <li key={d.id}>
              <a
                href={href(`/documents/${d.id}`)}
                className="flex flex-col gap-2 rounded-xl border border-line bg-surface px-4 py-3.5 text-ink no-underline hover:border-primary hover:text-ink"
              >
                <span className="text-[16.5px] leading-snug font-semibold">{d.title}</span>
                <span className="flex flex-wrap gap-1.5">
                  <InstitutionBadge code={d.institution} />
                  <TypeBadge status={d.legal_status} />
                  <StatusBadge current={d.is_current} />
                </span>
                <span className="flex flex-wrap gap-x-4 gap-y-0.5 text-[13.5px] text-muted">
                  <span>
                    {t.published}: {formatDate(d.publication_date, t)}
                  </span>
                  <span>
                    {d.page_count} {t.pages_n}
                  </span>
                  <span>{d.original_languages.map((l) => t.langs[l]).join(', ')}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function DocumentDetailPage({ id }: { id: string }) {
  const t = useT()
  const { data: doc, error, loading, reload } = useFetch(`document:${id}`, (signal) => getDocument(id, signal))
  const notFound = error && 'status' in error && error.status === 404

  return (
    <div className={wrapWide}>
      <a href={href('/documents')} className={linkBtn}>
        <ArrowLeftIcon size={16} />
        {t.back}
      </a>
      {loading ? (
        <span className="skel mt-2 block h-64 rounded-xl bg-surface-2" aria-hidden="true" />
      ) : notFound || (!error && !doc) ? (
        <p className="mt-4 rounded-xl border border-dashed border-line px-4 py-8 text-center text-muted">{t.doc_not_found}</p>
      ) : error || !doc ? (
        <LoadError onRetry={reload} />
      ) : (
        <article className={cx(card, 'mt-2 flex flex-col gap-4.5')}>
          <div className="flex flex-wrap gap-1.5">
            <InstitutionBadge code={doc.institution} />
            <TypeBadge status={doc.legal_status} />
            <StatusBadge current={doc.is_current} />
          </div>
          <h1 className="m-0 text-[clamp(22px,4vw,28px)] leading-tight font-bold">{doc.title}</h1>
          {!doc.is_current && (
            <div className="flex items-start gap-2.5 rounded-xl border border-warn-line bg-warn-bg px-3.5 py-3 text-[15px] text-warn">
              <ClockIcon className="mt-0.5" />
              <div>
                <p className="m-0">{t.superseded}</p>
                {doc.replaced_by && (
                  <a href={href(`/documents/${doc.replaced_by}`)} className="mt-1 inline-block font-semibold text-warn underline underline-offset-[3px] hover:text-warn">
                    {t.replaced_by}: {doc.replaced_by_title ?? doc.replaced_by}
                  </a>
                )}
              </div>
            </div>
          )}
          <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-3">
            {(
              [
                [t.institution, t.inst[doc.institution] ?? doc.institution, true],
                [t.type, t.types[doc.legal_status]],
                [t.status, doc.is_current ? t.current : t.outdated],
                [t.published, formatDate(doc.publication_date, t)],
                [t.effective, formatDate(doc.effective_date, t)],
                [t.pages_total, String(doc.page_count)],
                [t.orig_lang, doc.original_languages.map((l) => t.langs[l]).join(', ') || '—'],
              ] as [string, string, boolean?][]
            ).map(([k, v, full]) => (
              <div key={k} className={cx('min-w-0', full && 'col-span-2 md:col-span-3')}>
                <dt className="text-[12.5px] font-semibold text-muted">{k}</dt>
                <dd className="m-0 text-[15px] [overflow-wrap:anywhere]">{v}</dd>
              </div>
            ))}
          </dl>
          {doc.source_url && (
            <div>
              <a href={doc.source_url} target="_blank" rel="noopener noreferrer" className={cx(btn.primary, btn.md)}>
                {t.open_original}
                <ExternalIcon size={16} />
                <span className="sr-only">{t.opens_new_tab}</span>
              </a>
            </div>
          )}
        </article>
      )}
    </div>
  )
}
