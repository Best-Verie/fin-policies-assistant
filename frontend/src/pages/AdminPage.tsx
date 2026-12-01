// Internal admin screens. English only for now; uses mock data until the
// backend has upload and team endpoints.
import { useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react'
import { href } from '../app/router'
import { Badge } from '../components/Badges'
import { SearchIcon, UploadIcon } from '../components/Icons'
import { badgeTone, btn, card, cx, field, input, label, wrapWide } from '../components/ui'
import { DOCUMENTS } from '../mock/documents'
import { QUEUE, STAGES, TEAM, type MemberStatus, type QueueItem, type Role, type TeamMember } from '../mock/admin'

const LANG_NAMES = { en: 'English', fr: 'French', rw: 'Kinyarwanda' }

function DocumentsTab() {
  const [queue, setQueue] = useState<QueueItem[]>(QUEUE)
  const [fileName, setFileName] = useState('')
  const [dragOver, setDragOver] = useState(false)
  const [message, setMessage] = useState('')
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const file = e.dataTransfer.files?.[0]
    if (file) setFileName(file.name)
  }

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    const title = (new FormData(form).get('title') as string | null)?.trim() ?? ''
    const name = fileName || (title ? `${title.replace(/\s+/g, '_')}.pdf` : 'Untitled_document.pdf')
    const id = `u${Date.now()}`
    setQueue((q) => [{ id, name, stage: 0, failed: false, reason: '' }, ...q])
    setMessage(`Added ${name} to the processing queue.`)
    setFileName('')
    form.reset()
    // Simulate the pipeline moving through its stages.
    for (let stage = 1; stage <= 4; stage++) {
      timers.current.push(setTimeout(() => setQueue((q) => q.map((x) => (x.id === id ? { ...x, stage } : x))), stage * 1400))
    }
  }

  return (
    <>
      <p className="mt-4 mb-0 max-w-[660px] text-[16.5px] text-muted">Add a source PDF and its metadata. The document becomes searchable once processing reaches Ready.</p>
      <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <form className={card} onSubmit={submit}>
          <label
            onDragOver={(e) => {
              e.preventDefault()
              setDragOver(true)
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            className={cx(
              'flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed px-4 py-7 text-center focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-focus',
              dragOver ? 'border-primary bg-primary-soft' : 'border-line bg-bg hover:border-primary hover:bg-primary-soft',
            )}
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-soft text-primary">
              <UploadIcon />
            </span>
            <strong className="[overflow-wrap:anywhere]">{fileName || 'Drop a PDF here or click to choose'}</strong>
            <span className="text-sm text-muted">{fileName ? 'Ready to upload. Fill in the details below.' : 'PDF only, up to 50 MB'}</span>
            <input type="file" accept="application/pdf" className="sr-only" onChange={(e) => setFileName(e.target.files?.[0]?.name ?? '')} />
          </label>

          <div className="mt-4.5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className={cx(field, 'sm:col-span-2')}>
              <label htmlFor="a-title" className={label}>Title</label>
              <input id="a-title" name="title" className={input} />
            </div>
            <div className={field}>
              <label htmlFor="a-inst" className={label}>Institution</label>
              <select id="a-inst" name="institution" className={input}>
                <option>BNR</option>
                <option>MINECOFIN</option>
                <option>RRA</option>
                <option>CMA</option>
              </select>
            </div>
            <div className={field}>
              <label htmlFor="a-type" className={label}>Document type</label>
              <select id="a-type" name="type" className={input}>
                <option value="law">Law</option>
                <option value="regulation">Regulation</option>
                <option value="policy">Policy</option>
                <option value="guideline">Guideline</option>
                <option value="proposal">Proposal</option>
                <option value="explanatory">Explanatory</option>
              </select>
            </div>
            <div className={field}>
              <label htmlFor="a-pub" className={label}>Publication date</label>
              <input id="a-pub" name="pub" type="date" className={input} />
            </div>
            <div className={field}>
              <label htmlFor="a-eff" className={label}>Effective date</label>
              <input id="a-eff" name="eff" type="date" className={input} />
            </div>
            <div className={field}>
              <label htmlFor="a-ver" className={label}>Version</label>
              <input id="a-ver" name="version" placeholder="e.g. 2024.1" className={input} />
            </div>
            <div className={field}>
              <label htmlFor="a-url" className={label}>Source URL</label>
              <input id="a-url" name="url" type="url" placeholder="https://" className={input} />
            </div>
            <fieldset className="m-0 border-0 p-0 sm:col-span-2">
              <legend className={cx(label, 'mb-1.5 p-0')}>Original languages</legend>
              <div className="flex flex-wrap gap-x-4.5 gap-y-1">
                {(['en', 'fr', 'rw'] as const).map((l) => (
                  <label key={l} className="flex min-h-10 cursor-pointer items-center gap-2.5">
                    <input type="checkbox" name={`lang_${l}`} defaultChecked={l === 'en'} className="h-[18px] w-[18px] accent-primary" />
                    <span>{LANG_NAMES[l]}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className={field}>
              <span className={label}>Status</span>
              <label className="flex min-h-10 cursor-pointer items-center gap-2.5">
                <input type="checkbox" name="current" defaultChecked className="h-[18px] w-[18px] accent-primary" />
                <span>Is current (in force)</span>
              </label>
            </div>
            <div className={field}>
              <label htmlFor="a-sup" className={label}>Superseded by</label>
              <select id="a-sup" name="superseded" className={input}>
                <option value="">Nothing (latest version)</option>
                {DOCUMENTS.filter((d) => d.is_current).map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="mt-4.5 flex flex-wrap items-center gap-3">
            <button type="submit" className={cx(btn.primary, btn.md)}>Upload and process</button>
            {message && (
              <span role="status" className="text-sm font-semibold text-ok">
                {message}
              </span>
            )}
          </div>
        </form>

        <section className={card}>
          <h2 className="m-0 text-lg font-bold">Processing</h2>
          <ul className="mt-3 flex list-none flex-col gap-3 p-0">
            {queue.map((item) => (
              <li key={item.id} className="rounded-xl border border-line bg-bg px-3.5 py-3">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[14.5px] font-semibold [overflow-wrap:anywhere]">{item.name}</span>
                  <Badge tone={item.failed ? 'err' : item.stage === 4 ? 'ok' : 'neutral'}>{item.failed ? 'Failed' : STAGES[item.stage]}</Badge>
                </div>
                <div className="mt-2.5 h-1.5 overflow-hidden rounded bg-surface-2" aria-hidden="true">
                  <span className={cx('block h-full rounded transition-[width] duration-400', item.failed ? 'bg-err' : 'bg-primary')} style={{ width: `${item.failed ? 100 : (item.stage / 4) * 100}%` }} />
                </div>
                <div className="mt-1.5 flex flex-wrap gap-x-2.5 gap-y-0.5 text-xs text-muted">
                  {STAGES.map((s, i) => (
                    <span key={s} className={!item.failed && i <= item.stage ? 'font-semibold text-ink' : undefined}>
                      {s}
                    </span>
                  ))}
                </div>
                {item.failed && <p className="mt-2 mb-0 text-[13.5px] text-err">{item.reason}</p>}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <h2 className="mt-8 mb-0 text-lg font-bold">Processed documents</h2>
      <div className="mt-3 overflow-x-auto rounded-xl border border-line bg-surface">
        <table className="w-full min-w-[780px] border-collapse text-sm">
          <caption className="sr-only">Processed documents with chunk counts per language</caption>
          <thead>
            <tr className="bg-surface-2 text-left text-[12.5px] text-muted">
              <th scope="col" className="px-3.5 py-2.5 font-bold">Title</th>
              <th scope="col" className="px-3.5 py-2.5 font-bold">Institution</th>
              <th scope="col" className="px-3.5 py-2.5 font-bold">Status</th>
              <th scope="col" className="px-3.5 py-2.5 text-right font-bold">rw</th>
              <th scope="col" className="px-3.5 py-2.5 text-right font-bold">en</th>
              <th scope="col" className="px-3.5 py-2.5 text-right font-bold">fr</th>
              <th scope="col" className="px-3.5 py-2.5 text-right font-bold">Total</th>
            </tr>
          </thead>
          <tbody>
            {DOCUMENTS.map((d) => (
              <tr key={d.id} className="border-t border-line align-top">
                <td className="px-3.5 py-2.5">{d.title}</td>
                <td className="px-3.5 py-2.5">{d.institution}</td>
                <td className="px-3.5 py-2.5">
                  <Badge tone={d.is_current ? 'ok' : 'warn'}>{d.is_current ? 'Ready' : 'Ready · outdated'}</Badge>
                </td>
                <td className="px-3.5 py-2.5 text-right tabular-nums">{d.chunks.rw}</td>
                <td className="px-3.5 py-2.5 text-right tabular-nums">{d.chunks.en}</td>
                <td className="px-3.5 py-2.5 text-right tabular-nums">{d.chunks.fr}</td>
                <td className="px-3.5 py-2.5 text-right font-bold tabular-nums">{d.chunks.rw + d.chunks.en + d.chunks.fr}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

const ROLE_LABEL: Record<Role, string> = { admin: 'Admin', editor: 'Editor', reviewer: 'Reviewer' }
const STATUS_LABEL: Record<MemberStatus, string> = { active: 'Active', invited: 'Invited', deactivated: 'Deactivated' }
const STATUS_TONE: Record<MemberStatus, keyof typeof badgeTone> = { active: 'ok', invited: 'warn', deactivated: 'neutral' }

function UsersTab() {
  const [team, setTeam] = useState<TeamMember[]>(TEAM)
  const [query, setQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [note, setNote] = useState<{ id: string; text: string } | null>(null)
  const [invite, setInvite] = useState<{ text: string; error: boolean } | null>(null)
  const noteTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(noteTimer.current), [])

  const flash = (id: string, text: string) => {
    setNote({ id, text })
    clearTimeout(noteTimer.current)
    noteTimer.current = setTimeout(() => setNote(null), 3500)
  }
  const patch = (id: string, p: Partial<TeamMember>) => setTeam((list) => list.map((m) => (m.id === id ? { ...m, ...p } : m)))

  const activeAdmins = team.filter((m) => m.role === 'admin' && m.status === 'active').length
  const q = query.trim().toLowerCase()
  const shown = team.filter(
    (m) => (!q || `${m.name} ${m.email}`.toLowerCase().includes(q)) && (!roleFilter || m.role === roleFilter) && (!statusFilter || m.status === statusFilter),
  )
  const count = (s: MemberStatus) => team.filter((m) => m.status === s).length

  const sendInvite = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    const data = new FormData(form)
    const name = String(data.get('fullname') ?? '').trim()
    const email = String(data.get('email') ?? '').trim().toLowerCase()
    if (!name || !email) return
    if (team.some((m) => m.email.toLowerCase() === email)) {
      setInvite({ text: 'That email is already on the team.', error: true })
      return
    }
    const reviews = (['rw', 'fr'] as const).filter((l) => data.get(`rev_${l}`))
    // TODO: call the backend invite endpoint once it exists.
    setTeam((list) => [...list, { id: `u${Date.now()}`, name, email, role: data.get('role') as Role, status: 'invited', last: 'Invite sent just now', reviews: [...reviews] }])
    setInvite({ text: `Invite sent to ${email}.`, error: false })
    setQuery('')
    setRoleFilter('')
    setStatusFilter('')
    form.reset()
  }

  return (
    <>
      <p className="mt-4 mb-0 max-w-[660px] text-[16.5px] text-muted">Manage who can upload documents, edit metadata and review translations. The public site has no accounts.</p>
      <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className={card}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="m-0 text-lg font-bold">Team members</h2>
            <span className="text-sm text-muted">
              {count('active')} active · {count('invited')} invited · {count('deactivated')} deactivated
            </span>
          </div>
          <div className="mt-3.5 flex flex-wrap items-end gap-3">
            <div className={cx(field, 'flex-[1_1_200px]')}>
              <label htmlFor="u-q" className={label}>Search name or email</label>
              <div className="relative">
                <SearchIcon className="pointer-events-none absolute top-3 left-3 text-muted" />
                <input id="u-q" type="search" value={query} onChange={(e) => setQuery(e.target.value)} className={cx(input, 'pl-10')} />
              </div>
            </div>
            <div className={cx(field, 'flex-[0_1_160px]')}>
              <label htmlFor="u-role" className={label}>Role</label>
              <select id="u-role" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className={input}>
                <option value="">All roles</option>
                <option value="admin">Admin</option>
                <option value="editor">Editor</option>
                <option value="reviewer">Reviewer</option>
              </select>
            </div>
            <div className={cx(field, 'flex-[0_1_160px]')}>
              <label htmlFor="u-status" className={label}>Status</label>
              <select id="u-status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={input}>
                <option value="">All</option>
                <option value="active">Active</option>
                <option value="invited">Invited</option>
                <option value="deactivated">Deactivated</option>
              </select>
            </div>
          </div>

          <ul className="mt-3.5 list-none overflow-hidden rounded-xl border border-line bg-surface p-0" aria-label="Team members">
            {shown.map((m) => {
              const lastAdmin = m.role === 'admin' && m.status === 'active' && activeAdmins <= 1
              return (
                <li key={m.id} className="grid grid-cols-2 items-center gap-3 border-b border-line px-4 py-3 last:border-b-0 2xl:grid-cols-[minmax(0,2.2fr)_130px_110px_minmax(0,1fr)_minmax(0,1.5fr)]">
                  <div className="col-span-2 flex min-w-0 items-center gap-3 2xl:col-span-1">
                    <span className="flex h-9.5 w-9.5 flex-none items-center justify-center rounded-full bg-primary-soft text-sm font-bold text-primary" aria-hidden="true">
                      {m.name
                        .split(' ')
                        .map((p) => p[0])
                        .slice(0, 2)
                        .join('')}
                    </span>
                    <div className="min-w-0">
                      <p className="m-0 flex flex-wrap items-center gap-1.5 leading-snug font-semibold">
                        {m.name}
                        {m.you && <Badge tone="neutral">You</Badge>}
                      </p>
                      <p className="m-0 text-[13.5px] leading-snug text-muted [overflow-wrap:anywhere]">{m.email}</p>
                      {m.reviews.length > 0 && <p className="m-0 text-[13.5px] leading-snug text-muted">Reviews {m.reviews.map((l) => LANG_NAMES[l]).join(', ')}</p>}
                    </div>
                  </div>
                  <div className={field}>
                    <span className="text-xs font-semibold text-muted 2xl:sr-only">Role</span>
                    <select
                      value={m.role}
                      disabled={m.you || m.status === 'deactivated'}
                      aria-label={`Role for ${m.name}`}
                      onChange={(e) => {
                        const role = e.target.value as Role
                        if (lastAdmin && role !== 'admin') {
                          flash(m.id, 'Keep at least one active admin.')
                          return
                        }
                        patch(m.id, { role })
                        flash(m.id, `${m.name} is now ${ROLE_LABEL[role]}.`)
                      }}
                      className={cx(input, 'min-h-10 py-1.5 text-sm disabled:opacity-60')}
                    >
                      <option value="admin">Admin</option>
                      <option value="editor">Editor</option>
                      <option value="reviewer">Reviewer</option>
                    </select>
                  </div>
                  <div>
                    <span className="block text-xs font-semibold text-muted 2xl:sr-only">Status</span>
                    <Badge tone={STATUS_TONE[m.status]}>{STATUS_LABEL[m.status]}</Badge>
                  </div>
                  <div>
                    <span className="block text-xs font-semibold text-muted 2xl:sr-only">Last active</span>
                    <span className="text-sm">{m.last}</span>
                  </div>
                  <div className="col-span-2 flex flex-wrap gap-1.5 2xl:col-span-1 2xl:justify-end">
                    {m.status === 'invited' && (
                      <button type="button" className={cx(btn.ghost, btn.sm)} onClick={() => flash(m.id, `Invite sent again to ${m.email}.`)}>
                        Resend invite
                      </button>
                    )}
                    {m.status === 'active' && !m.you && !lastAdmin && (
                      <button
                        type="button"
                        className={cx(btn.ghost, btn.sm)}
                        onClick={() => {
                          patch(m.id, { status: 'deactivated' })
                          flash(m.id, `${m.name} can no longer sign in.`)
                        }}
                      >
                        Deactivate
                      </button>
                    )}
                    {m.status === 'deactivated' && (
                      <button
                        type="button"
                        className={cx(btn.ghost, btn.sm)}
                        onClick={() => {
                          patch(m.id, { status: 'active' })
                          flash(m.id, `${m.name} is active again.`)
                        }}
                      >
                        Reactivate
                      </button>
                    )}
                    {!m.you && !lastAdmin && (
                      <button type="button" className={cx(btn.ghost, btn.sm)} aria-label={`Remove ${m.name}`} onClick={() => setConfirmId(m.id)}>
                        Remove
                      </button>
                    )}
                  </div>
                  {confirmId === m.id && (
                    <div className="col-span-full flex flex-wrap items-center gap-2 rounded-[10px] bg-err-bg px-3 py-2.5 text-sm text-err" role="alert">
                      <span className="flex-[1_1_220px]">Remove {m.name}? They lose access right away. This can't be undone.</span>
                      <button
                        type="button"
                        className={cx(btn.danger, btn.sm)}
                        onClick={() => {
                          setTeam((list) => list.filter((x) => x.id !== m.id))
                          setConfirmId(null)
                        }}
                      >
                        Remove
                      </button>
                      <button type="button" className={cx(btn.ghost, btn.sm)} onClick={() => setConfirmId(null)}>
                        Cancel
                      </button>
                    </div>
                  )}
                  {note?.id === m.id && (
                    <p className="col-span-full m-0 text-sm font-semibold text-ok" role="status">
                      {note.text}
                    </p>
                  )}
                </li>
              )
            })}
          </ul>
          {shown.length === 0 && <p className="mt-3 rounded-xl border border-dashed border-line px-4 py-8 text-center text-muted">No team members match these filters.</p>}
        </section>

        <div className="flex flex-col gap-5">
          <form className={card} onSubmit={sendInvite}>
            <h2 className="m-0 text-lg font-bold">Invite a team member</h2>
            <div className="mt-4 grid gap-3.5">
              <div className={field}>
                <label htmlFor="i-name" className={label}>Full name</label>
                <input id="i-name" name="fullname" required className={input} />
              </div>
              <div className={field}>
                <label htmlFor="i-email" className={label}>Work email</label>
                <input id="i-email" name="email" type="email" required className={input} />
              </div>
              <div className={field}>
                <label htmlFor="i-role" className={label}>Role</label>
                <select id="i-role" name="role" className={input}>
                  <option value="editor">Editor</option>
                  <option value="reviewer">Reviewer</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <fieldset className="m-0 border-0 p-0">
                <legend className={cx(label, 'mb-1.5 p-0')}>Reviews translations in (optional)</legend>
                <div className="flex flex-wrap gap-x-4.5">
                  <label className="flex min-h-10 cursor-pointer items-center gap-2.5">
                    <input type="checkbox" name="rev_rw" className="h-[18px] w-[18px] accent-primary" />
                    <span>Kinyarwanda</span>
                  </label>
                  <label className="flex min-h-10 cursor-pointer items-center gap-2.5">
                    <input type="checkbox" name="rev_fr" className="h-[18px] w-[18px] accent-primary" />
                    <span>Français</span>
                  </label>
                </div>
              </fieldset>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button type="submit" className={cx(btn.primary, btn.md)}>Send invite</button>
              {invite && (
                <span role="status" className={cx('text-sm font-semibold', invite.error ? 'text-err' : 'text-ok')}>
                  {invite.text}
                </span>
              )}
            </div>
          </form>
          <section className={card}>
            <h2 className="m-0 text-lg font-bold">What each role can do</h2>
            <ul className="mt-2.5 flex list-none flex-col gap-3 p-0">
              <li className="flex flex-col gap-0.5">
                <strong>Admin</strong>
                <span className="text-sm text-muted">Everything an editor can do, plus manage team members and delete documents.</span>
              </li>
              <li className="flex flex-col gap-0.5">
                <strong>Editor</strong>
                <span className="text-sm text-muted">Upload documents, edit metadata, mark documents current or superseded, retry failed processing.</span>
              </li>
              <li className="flex flex-col gap-0.5">
                <strong>Reviewer</strong>
                <span className="text-sm text-muted">Review French and Kinyarwanda translations and handle problem reports from users. Cannot upload.</span>
              </li>
            </ul>
          </section>
        </div>
      </div>
    </>
  )
}

export default function AdminPage({ tab }: { tab: 'documents' | 'users' }) {
  const tabCls = (on: boolean) =>
    cx(
      '-mb-px flex min-h-11 items-center border-b-3 px-3.5 py-2.5 text-[15px] font-semibold whitespace-nowrap no-underline',
      on ? 'border-primary text-primary hover:text-primary' : 'border-transparent text-muted hover:text-ink',
    )
  return (
    <div className={wrapWide} lang="en">
      <div className="flex flex-wrap items-center gap-2.5">
        <h1 className="m-0 text-[clamp(25px,4.4vw,34px)] leading-tight font-extrabold tracking-tight">Admin</h1>
        <Badge tone="neutral">Internal · English only</Badge>
      </div>
      <nav aria-label="Admin sections" className="mt-4.5 flex gap-1 overflow-x-auto border-b border-line">
        <a href={href('/admin')} className={tabCls(tab === 'documents')} aria-current={tab === 'documents' ? 'page' : undefined}>
          Documents
        </a>
        <a href={href('/admin/users')} className={tabCls(tab === 'users')} aria-current={tab === 'users' ? 'page' : undefined}>
          Users
        </a>
      </nav>
      {tab === 'documents' ? <DocumentsTab /> : <UsersTab />}
    </div>
  )
}
