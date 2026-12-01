import type { ReactNode } from 'react'
import { useT } from '../app/prefs'
import type { LegalStatus } from '../types'
import { CheckIcon, ClockIcon } from './Icons'
import { badgeTone } from './ui'

export function Badge({ tone, children }: { tone: keyof typeof badgeTone; children: ReactNode }) {
  return <span className={badgeTone[tone]}>{children}</span>
}

export function InstitutionBadge({ code }: { code: string }) {
  return <Badge tone="inst">{code}</Badge>
}

export function TypeBadge({ status }: { status: LegalStatus }) {
  const t = useT()
  return <Badge tone={status === 'proposal' ? 'warn' : 'neutral'}>{t.types[status]}</Badge>
}

export function StatusBadge({ current }: { current: boolean }) {
  const t = useT()
  return current ? (
    <Badge tone="ok">
      <CheckIcon size={14} strokeWidth={2.4} />
      {t.current}
    </Badge>
  ) : (
    <Badge tone="warn">
      <ClockIcon size={14} strokeWidth={2.2} />
      {t.outdated}
    </Badge>
  )
}
