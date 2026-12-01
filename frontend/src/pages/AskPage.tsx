import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useT } from '../app/prefs'
import type { AskDemoOptions, Conversation } from '../app/useConversation'
import AnswerCard from '../components/AnswerCard'
import { ArrowRightIcon, InfoIcon } from '../components/Icons'
import { btn, cx, wrap } from '../components/ui'
import { USE_MOCK } from '../mock/answerApi'
import type { Outcome } from '../mock/answers'
import type { Citation } from '../types'

const CHIPS: { q: string; lang: 'en' | 'fr' | 'rw'; outcome: Outcome }[] = [
  { q: 'What documents do I need to open a bank account?', lang: 'en', outcome: 'bank' },
  { q: 'Quel est le capital minimum pour une banque ?', lang: 'fr', outcome: 'capital' },
  { q: 'Ni iyihe misoro isabwa ubucuruzi buto?', lang: 'rw', outcome: 'tax' },
  { q: 'Will mobile money transfer fees change next year?', lang: 'en', outcome: 'momo' },
]

// Prototype only: lets reviewers reach every answer state from the mock data.
const DEMOS: { label: string; q: string; opts: AskDemoOptions }[] = [
  { label: 'Answered, 2 sources', q: 'What documents do I need to open a bank account?', opts: { outcome: 'bank' } },
  { label: 'Proposal warning', q: 'Will mobile money transfer fees change next year?', opts: { outcome: 'momo' } },
  { label: 'Outdated source', q: 'When is the deadline to file my annual income tax return?', opts: { outcome: 'filing' } },
  { label: 'Sources conflict (FR)', q: 'Quel est le capital minimum pour une banque ?', opts: { outcome: 'capital' } },
  { label: 'Kinyarwanda answer', q: 'Ni iyihe misoro isabwa ubucuruzi buto?', opts: { outcome: 'tax' } },
  { label: 'Not enough information', q: 'Can I get a loan for a motorbike without a payslip?', opts: { outcome: 'none' } },
  { label: 'Error', q: 'How do I open a bank account for my business?', opts: { outcome: 'error' } },
  { label: 'Loading (stays)', q: 'How do I report mobile money fraud?', opts: { stall: true } },
]

const SHOW_DEMOS = import.meta.env.VITE_SHOW_DEMOS !== 'false'

export default function AskPage({ conversation, onViewSource }: { conversation: Conversation; onViewSource: (c: Citation) => void }) {
  const t = useT()
  const { entries, ask, retry, toggleSimple, update, clear } = conversation
  const [input, setInput] = useState('')
  const lastCount = useRef(entries.length)

  useEffect(() => {
    if (entries.length > lastCount.current) {
      const last = entries[entries.length - 1]
      document.getElementById(`entry-${last.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
    lastCount.current = entries.length
  }, [entries])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!input.trim()) return
    ask(input)
    setInput('')
  }

  const empty = entries.length === 0

  return (
    <div className={wrap}>
      {empty && (
        <section className="pt-5 pb-2">
          <h1 className="m-0 max-w-[680px] text-[clamp(28px,5.6vw,42px)] leading-[1.05] font-extrabold tracking-[-0.02em] uppercase">{t.hero_title}</h1>
          <p className="mt-3 mb-0 max-w-[640px] text-[17px] text-muted">{t.hero_sub}</p>
        </section>
      )}

      <div className="flex flex-col gap-7.5" aria-live="polite">
        {entries.map((entry) => (
          <article key={entry.id} id={`entry-${entry.id}`} className="flex scroll-mt-21 flex-col gap-3">
            <div className="max-w-[88%] self-end rounded-md border-r-4 border-primary bg-primary-soft px-4 py-2.5">
              <span className="block text-xs font-bold tracking-wider text-primary uppercase">{t.you}</span>
              <p className="m-0 font-medium [overflow-wrap:anywhere]">{entry.question}</p>
            </div>
            <AnswerCard
              entry={entry}
              onRetry={() => retry(entry.id)}
              onToggleSimple={() => toggleSimple(entry.id)}
              onUpdate={(patch) => update(entry.id, patch)}
              onViewSource={onViewSource}
            />
          </article>
        ))}
      </div>

      <form
        onSubmit={submit}
        className={cx(empty ? 'mt-5.5' : 'sticky bottom-0 z-20 mt-6.5 bg-bg pt-3 pb-3.5 shadow-[0_-1px_0_var(--line)]')}
      >
        <label htmlFor="question" className="sr-only">
          {t.ask_label}
        </label>
        <div className="flex items-stretch gap-2 rounded-lg border-2 border-ink bg-surface p-1.5 shadow-[4px_4px_0_var(--primary)] focus-within:ring-3 focus-within:ring-focus/40">
          <input
            id="question"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t.ask_placeholder}
            autoComplete="off"
            className="min-w-0 flex-1 bg-transparent p-2.5 text-[17px] text-ink outline-none placeholder:text-muted focus-visible:outline-none"
          />
          <button type="submit" disabled={!input.trim()} className={cx(btn.primary, btn.md, 'flex-none')}>
            <span>{t.ask_btn}</span>
            <ArrowRightIcon size={16} strokeWidth={2.2} />
          </button>
        </div>
        <p className="mt-2 mb-0 flex items-start gap-1.5 text-[13.5px] leading-snug text-muted">
          <InfoIcon size={16} className="mt-px" />
          <span>{t.disclaimer}</span>
        </p>
      </form>

      {empty && (
        <section className="mt-7">
          <h2 className="m-0 mb-2.5 text-[13px] font-bold tracking-wider text-muted uppercase">{t.examples}</h2>
          <div className="flex flex-col gap-2 sm:grid sm:grid-cols-2">
            {CHIPS.map((c) => (
              <button
                key={c.q}
                type="button"
                onClick={() => ask(c.q, USE_MOCK ? { outcome: c.outcome } : undefined)}
                className="flex min-h-13 cursor-pointer items-start gap-2.5 rounded-md border-[1.5px] border-ink/15 bg-surface px-3.5 py-3 text-left text-[15px] leading-snug text-ink transition-[box-shadow,border-color] hover:border-ink hover:shadow-[3px_3px_0_var(--primary)]"
              >
                <span className="mt-px flex-none rounded-md bg-surface-2 px-1.5 py-0.5 text-[11px] font-bold text-muted">{c.lang.toUpperCase()}</span>
                <span lang={c.lang}>{c.q}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="mt-7 flex flex-wrap items-start gap-2.5">
        {SHOW_DEMOS && (
          <details className="flex-[1_1_280px] rounded-xl border border-dashed border-line bg-surface px-3.5 text-sm" lang="en">
            <summary className="flex min-h-11 cursor-pointer items-center gap-2 py-2.5 font-semibold text-muted">
              <span className="rounded-md bg-surface-2 px-1.5 py-0.5 text-[11px] font-bold tracking-wide uppercase">Prototype</span>
              Preview an answer state
            </summary>
            <div className="flex flex-wrap gap-2 pb-3.5">
              {DEMOS.map((d) => (
                <button key={d.label} type="button" className={cx(btn.ghost, btn.sm)} onClick={() => ask(d.q, d.opts)}>
                  {d.label}
                </button>
              ))}
            </div>
          </details>
        )}
        {!empty && (
          <button type="button" className={cx(btn.ghost, btn.sm)} onClick={clear}>
            {t.new_chat}
          </button>
        )}
      </div>
    </div>
  )
}
