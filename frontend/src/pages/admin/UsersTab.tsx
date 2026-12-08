import { useCallback, useEffect, useState, type FormEvent } from 'react'
import * as adminApi from '../../api/admin'
import { errorText, useAdminCall } from '../../app/useAdminCall'
import { useSession } from '../../app/session'
import { Badge } from '../../components/Badges'
import { SearchIcon } from '../../components/Icons'
import { badgeTone, btn, card, cx, field, input, label } from '../../components/ui'
import type { Language, Role, TeamMember } from '../../types'

const ROLE_LABEL: Record<Role, string> = { admin: 'Admin', editor: 'Editor', reviewer: 'Reviewer' }
const STATUS_LABEL: Record<TeamMember['status'], string> = { active: 'Active', invited: 'Invited', deactivated: 'Deactivated' }
const STATUS_TONE: Record<TeamMember['status'], keyof typeof badgeTone> = { active: 'ok', invited: 'warn', deactivated: 'neutral' }
const LANG_NAMES: Record<Language, string> = { en: 'English', fr: 'French', rw: 'Kinyarwanda' }

function when(iso: string | null): string {
  if (!iso) return 'Never'
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

/** Shows an invite link with a copy button. There is no email sending, so the admin passes it on. */
function InviteLink({ token, name }: { token: string; name: string }) {
  const link = adminApi.inviteLink(token)
  const [copied, setCopied] = useState(false)
  return (
    <div className="col-span-full rounded-[10px] bg-ok-bg px-3 py-2.5 text-sm text-ok">
      <p className="m-0 font-semibold">Send this link to {name}. It works once and expires in 7 days.</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <input readOnly value={link} onFocus={(e) => e.currentTarget.select()} className={cx(input, 'min-h-10 flex-1 text-[13px]')} aria-label="Invite link" />
        <button
          type="button"
          className={cx(btn.ghost, btn.sm)}
          onClick={() => {
            navigator.clipboard?.writeText(link).then(
              () => setCopied(true),
              () => setCopied(false),
            )
          }}
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
    </div>
  )
}

export default function UsersTab() {
  const { user: me } = useSession()
  const call = useAdminCall()
  const [team, setTeam] = useState<TeamMember[] | null>(null)
  const [loadError, setLoadError] = useState('')
  const [query, setQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [confirmId, setConfirmId] = useState<number | null>(null)
  const [rowNote, setRowNote] = useState<{ id: number; text: string; error: boolean } | null>(null)
  const [links, setLinks] = useState<Record<number, string>>({})
  const [inviteError, setInviteError] = useState('')
  const [inviting, setInviting] = useState(false)

  const load = useCallback(async () => {
    try {
      setTeam(await call(adminApi.listTeam))
      setLoadError('')
    } catch (err) {
      setLoadError(errorText(err))
    }
  }, [call])

  useEffect(() => {
    let cancelled = false
    call(adminApi.listTeam).then(
      (t) => !cancelled && setTeam(t),
      (err) => !cancelled && setLoadError(errorText(err)),
    )
    return () => {
      cancelled = true
    }
  }, [call])

  const act = async (id: number, fn: (token: string) => Promise<unknown>, done: string) => {
    try {
      await call(fn)
      setRowNote({ id, text: done, error: false })
      await load()
    } catch (err) {
      setRowNote({ id, text: errorText(err), error: true })
    }
  }

  const sendInvite = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    const data = new FormData(form)
    setInviting(true)
    setInviteError('')
    try {
      const res = await call((token) =>
        adminApi.inviteMember(token, {
          name: String(data.get('fullname') ?? '').trim(),
          email: String(data.get('email') ?? '').trim(),
          role: data.get('role') as Role,
          review_languages: data.getAll('review_languages') as Language[],
        }),
      )
      setLinks((l) => ({ ...l, [res.user.id]: res.invite_token }))
      setQuery('')
      setRoleFilter('')
      setStatusFilter('')
      form.reset()
      await load()
    } catch (err) {
      setInviteError(errorText(err))
    } finally {
      setInviting(false)
    }
  }

  const all = team ?? []
  const q = query.trim().toLowerCase()
  const shown = all.filter(
    (m) => (!q || `${m.name} ${m.email}`.toLowerCase().includes(q)) && (!roleFilter || m.role === roleFilter) && (!statusFilter || m.status === statusFilter),
  )
  const count = (s: TeamMember['status']) => all.filter((m) => m.status === s).length
  const activeAdmins = all.filter((m) => m.role === 'admin' && m.status === 'active').length

  return (
    <>
      <p className="mt-4 mb-0 max-w-[660px] text-[16.5px] text-muted">Manage who can upload documents and review translations. Readers of the public site don't need accounts.</p>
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
              <label htmlFor="u-q" className={label}>
                Search name or email
              </label>
              <div className="relative">
                <SearchIcon className="pointer-events-none absolute top-3 left-3 text-muted" />
                <input id="u-q" type="search" value={query} onChange={(e) => setQuery(e.target.value)} className={cx(input, 'pl-10')} />
              </div>
            </div>
            <div className={cx(field, 'flex-[0_1_160px]')}>
              <label htmlFor="u-role" className={label}>
                Role
              </label>
              <select id="u-role" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className={input}>
                <option value="">All roles</option>
                <option value="admin">Admin</option>
                <option value="editor">Editor</option>
                <option value="reviewer">Reviewer</option>
              </select>
            </div>
            <div className={cx(field, 'flex-[0_1_160px]')}>
              <label htmlFor="u-status" className={label}>
                Status
              </label>
              <select id="u-status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={input}>
                <option value="">All</option>
                <option value="active">Active</option>
                <option value="invited">Invited</option>
                <option value="deactivated">Deactivated</option>
              </select>
            </div>
          </div>

          {loadError && (
            <p className="mt-3 mb-0 text-sm text-err" role="alert">
              {loadError}
            </p>
          )}
          {team === null && !loadError && <p className="mt-3 mb-0 text-sm text-muted">Loading…</p>}

          <ul className="mt-3.5 list-none overflow-hidden rounded-xl border border-line bg-surface p-0" aria-label="Team members">
            {shown.map((m) => {
              const isMe = m.id === me?.id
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
                        {isMe && <Badge tone="neutral">You</Badge>}
                      </p>
                      <p className="m-0 text-[13.5px] leading-snug text-muted [overflow-wrap:anywhere]">{m.email}</p>
                      {m.review_languages.length > 0 && (
                        <p className="m-0 text-[13.5px] leading-snug text-muted">Reviews {m.review_languages.map((l) => LANG_NAMES[l]).join(', ')}</p>
                      )}
                    </div>
                  </div>
                  <div className={field}>
                    <span className="text-xs font-semibold text-muted 2xl:sr-only">Role</span>
                    <select
                      value={m.role}
                      disabled={isMe || m.status === 'deactivated'}
                      aria-label={`Role for ${m.name}`}
                      onChange={(e) => {
                        const role = e.target.value as Role
                        act(m.id, (token) => adminApi.updateMember(token, m.id, { role }), `${m.name} is now ${ROLE_LABEL[role]}.`)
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
                    <span className="block text-xs font-semibold text-muted 2xl:sr-only">Last sign-in</span>
                    <span className="text-sm">{m.status === 'invited' ? 'Invite pending' : when(m.last_login_at)}</span>
                  </div>
                  <div className="col-span-2 flex flex-wrap gap-1.5 2xl:col-span-1 2xl:justify-end">
                    {m.status === 'invited' && (
                      <button
                        type="button"
                        className={cx(btn.ghost, btn.sm)}
                        onClick={async () => {
                          try {
                            const res = await call((token) => adminApi.resendInvite(token, m.id))
                            setLinks((l) => ({ ...l, [m.id]: res.invite_token }))
                            setRowNote(null)
                          } catch (err) {
                            setRowNote({ id: m.id, text: errorText(err), error: true })
                          }
                        }}
                      >
                        New invite link
                      </button>
                    )}
                    {m.status === 'active' && !isMe && !lastAdmin && (
                      <button
                        type="button"
                        className={cx(btn.ghost, btn.sm)}
                        onClick={() => act(m.id, (token) => adminApi.updateMember(token, m.id, { status: 'deactivated' }), `${m.name} can no longer sign in.`)}
                      >
                        Deactivate
                      </button>
                    )}
                    {m.status === 'deactivated' && (
                      <button
                        type="button"
                        className={cx(btn.ghost, btn.sm)}
                        onClick={() => act(m.id, (token) => adminApi.updateMember(token, m.id, { status: 'active' }), `${m.name} is active again.`)}
                      >
                        Reactivate
                      </button>
                    )}
                    {!isMe && !lastAdmin && (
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
                        onClick={async () => {
                          setConfirmId(null)
                          await act(m.id, (token) => adminApi.removeMember(token, m.id), `${m.name} was removed.`)
                        }}
                      >
                        Remove
                      </button>
                      <button type="button" className={cx(btn.ghost, btn.sm)} onClick={() => setConfirmId(null)}>
                        Cancel
                      </button>
                    </div>
                  )}
                  {links[m.id] && m.status === 'invited' && <InviteLink token={links[m.id]} name={m.name} />}
                  {rowNote?.id === m.id && (
                    <p className={cx('col-span-full m-0 text-sm font-semibold', rowNote.error ? 'text-err' : 'text-ok')} role="status">
                      {rowNote.text}
                    </p>
                  )}
                </li>
              )
            })}
          </ul>
          {team !== null && shown.length === 0 && (
            <p className="mt-3 rounded-xl border border-dashed border-line px-4 py-8 text-center text-muted">No team members match these filters.</p>
          )}
        </section>

        <div className="flex flex-col gap-5">
          <form className={card} onSubmit={sendInvite}>
            <h2 className="m-0 text-lg font-bold">Invite a team member</h2>
            <p className="mt-1 mb-0 text-sm text-muted">You'll get a link to send them. They choose their own password.</p>
            <div className="mt-4 grid gap-3.5">
              <div className={field}>
                <label htmlFor="i-name" className={label}>
                  Full name
                </label>
                <input id="i-name" name="fullname" required minLength={2} className={input} />
              </div>
              <div className={field}>
                <label htmlFor="i-email" className={label}>
                  Work email
                </label>
                <input id="i-email" name="email" type="email" required className={input} />
              </div>
              <div className={field}>
                <label htmlFor="i-role" className={label}>
                  Role
                </label>
                <select id="i-role" name="role" className={input}>
                  <option value="editor">Editor</option>
                  <option value="reviewer">Reviewer</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <fieldset className="m-0 border-0 p-0">
                <legend className={cx(label, 'mb-1.5 p-0')}>Reviews translations in (optional)</legend>
                <div className="flex flex-wrap gap-x-4.5">
                  {(['rw', 'fr'] as const).map((l) => (
                    <label key={l} className="flex min-h-10 cursor-pointer items-center gap-2.5">
                      <input type="checkbox" name="review_languages" value={l} className="h-[18px] w-[18px] accent-primary" />
                      <span>{LANG_NAMES[l]}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button type="submit" disabled={inviting} className={cx(btn.primary, btn.md)}>
                {inviting ? 'Creating…' : 'Create invite'}
              </button>
              {inviteError && (
                <span role="alert" className="text-sm font-semibold text-err">
                  {inviteError}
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
                <span className="text-sm text-muted">Upload documents and set their details.</span>
              </li>
              <li className="flex flex-col gap-0.5">
                <strong>Reviewer</strong>
                <span className="text-sm text-muted">See every document and its processing status. Cannot upload or delete.</span>
              </li>
            </ul>
          </section>
        </div>
      </div>
    </>
  )
}
