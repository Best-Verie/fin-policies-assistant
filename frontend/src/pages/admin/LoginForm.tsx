import { useState, type FormEvent } from 'react'
import { errorText } from '../../app/useAdminCall'
import { useSession } from '../../app/session'
import { btn, card, cx, field, input, label } from '../../components/ui'

export default function LoginForm() {
  const { signIn } = useSession()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await signIn(email, password)
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className={cx(card, 'mx-auto mt-6 flex max-w-[420px] flex-col gap-4')}>
      <div>
        <h2 className="m-0 text-xl font-extrabold">Sign in</h2>
        <p className="mt-1 mb-0 text-sm text-muted">For staff who manage documents and the team. Readers don't need an account.</p>
      </div>
      <div className={field}>
        <label htmlFor="login-email" className={label}>
          Email
        </label>
        <input id="login-email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
      </div>
      <div className={field}>
        <label htmlFor="login-password" className={label}>
          Password
        </label>
        <input
          id="login-password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={input}
        />
      </div>
      {error && (
        <p className="m-0 text-sm font-semibold text-err" role="alert">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className={cx(btn.primary, btn.md, 'justify-center')}>
        {busy ? 'Signing in…' : 'Sign in'}
      </button>
      <p className="m-0 text-[13px] text-muted">New team members get an invite link from an admin.</p>
    </form>
  )
}
