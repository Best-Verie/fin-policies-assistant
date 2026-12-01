// Internal admin area. English only for now. Requires signing in.
import { href } from '../app/router'
import { useSession } from '../app/session'
import { Badge } from '../components/Badges'
import { btn, cx, wrapWide } from '../components/ui'
import DocumentsTab from './admin/DocumentsTab'
import LoginForm from './admin/LoginForm'
import UsersTab from './admin/UsersTab'

const ROLE_LABEL = { admin: 'Admin', editor: 'Editor', reviewer: 'Reviewer' } as const

export default function AdminPage({ tab }: { tab: 'documents' | 'users' }) {
  const { user, checking, signOut } = useSession()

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
        {user && (
          <div className="ml-auto flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted">
              {user.name} · {ROLE_LABEL[user.role]}
            </span>
            <button type="button" className={cx(btn.ghost, btn.sm)} onClick={signOut}>
              Sign out
            </button>
          </div>
        )}
      </div>

      {checking ? (
        <p className="mt-6 text-muted">Checking your session…</p>
      ) : !user ? (
        <LoginForm />
      ) : (
        <>
          <nav aria-label="Admin sections" className="mt-4.5 flex gap-1 overflow-x-auto border-b border-line">
            <a href={href('/admin')} className={tabCls(tab === 'documents')} aria-current={tab === 'documents' ? 'page' : undefined}>
              Documents
            </a>
            {user.role === 'admin' && (
              <a href={href('/admin/users')} className={tabCls(tab === 'users')} aria-current={tab === 'users' ? 'page' : undefined}>
                Users
              </a>
            )}
          </nav>
          {tab === 'users' && user.role === 'admin' ? (
            <UsersTab />
          ) : tab === 'users' ? (
            <p className="mt-6 text-muted">Only admins can manage the team.</p>
          ) : (
            <DocumentsTab />
          )}
        </>
      )}
    </div>
  )
}
