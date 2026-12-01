// Where an invite link lands: the invitee sets a password and is signed in.
import { useState, type FormEvent } from 'react'
import * as adminApi from '../api/admin'
import { navigate } from '../app/router'
import { useSession } from '../app/session'
import { errorText } from '../app/useAdminCall'
import { useFetch } from '../app/useFetch'
import { btn, card, cx, field, input, label, wrap } from '../components/ui'

const MIN_LENGTH = 10

export default function AcceptInvitePage({ token }: { token: string }) {
  const { setSession } = useSession()
  const { data: invite, error: inviteError, loading } = useFetch(`invite:${token}`, () => adminApi.inviteDetails(token))
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (password.length < MIN_LENGTH) {
      setError(`Use at least ${MIN_LENGTH} characters.`)
      return
    }
    if (password !== repeat) {
      setError("The passwords don't match.")
      return
    }
    setBusy(true)
    setError('')
    try {
      const session = await adminApi.acceptInvite(token, password)
      setSession(session.token, session.user)
      navigate('/admin')
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={wrap} lang="en">
      <div className={cx(card, 'mx-auto mt-4 max-w-[460px]')}>
        <h1 className="m-0 text-2xl font-extrabold">Join the team</h1>
        {loading ? (
          <p className="mt-3 mb-0 text-muted">Checking your invite…</p>
        ) : inviteError || !invite ? (
          <p className="mt-3 mb-0 text-err" role="alert">
            {inviteError ? errorText(inviteError) : 'This invite link is invalid or has expired.'} Ask an admin for a new link.
          </p>
        ) : (
          <form onSubmit={submit} className="mt-3 flex flex-col gap-4">
            <p className="m-0 text-muted">
              Hi {invite.name}. Choose a password for <strong className="text-ink">{invite.email}</strong>.
            </p>
            <input type="email" autoComplete="username" value={invite.email} readOnly hidden />
            <div className={field}>
              <label htmlFor="new-password" className={label}>
                Password (at least {MIN_LENGTH} characters)
              </label>
              <input id="new-password" type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
            </div>
            <div className={field}>
              <label htmlFor="repeat-password" className={label}>
                Repeat password
              </label>
              <input id="repeat-password" type="password" autoComplete="new-password" required value={repeat} onChange={(e) => setRepeat(e.target.value)} className={input} />
            </div>
            {error && (
              <p className="m-0 text-sm font-semibold text-err" role="alert">
                {error}
              </p>
            )}
            <button type="submit" disabled={busy} className={cx(btn.primary, btn.md, 'justify-center')}>
              {busy ? 'Saving…' : 'Set password and sign in'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
