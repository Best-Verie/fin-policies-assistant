// Shared Tailwind class strings, so buttons and fields look the same everywhere.

const btnBase =
  'inline-flex items-center justify-center gap-2 rounded-md border font-bold leading-snug text-left no-underline cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 transition-colors'

export const btn = {
  primary: `${btnBase} border-transparent bg-primary text-on-primary hover:bg-primary-hover hover:text-on-primary`,
  ghost: `${btnBase} border-line bg-transparent text-ink hover:bg-surface-2 hover:text-ink`,
  soft: `${btnBase} border-transparent bg-primary-soft text-primary hover:border-primary`,
  danger: `${btnBase} border-transparent bg-err text-surface hover:opacity-90`,
  md: 'min-h-11 px-4 py-2.5 text-[15px]',
  sm: 'min-h-10 px-3 py-1.5 text-sm',
  lg: 'min-h-12 px-5 py-3 text-[15.5px]',
}

export const linkBtn =
  'inline-flex min-h-10 items-center gap-1.5 bg-transparent px-0.5 py-1.5 text-left font-semibold text-primary underline underline-offset-[3px] cursor-pointer'

export const iconBtn =
  'inline-flex h-11 w-11 flex-none items-center justify-center rounded-md text-ink hover:bg-surface-2 cursor-pointer'

const badgeBase =
  'inline-flex items-center gap-1 whitespace-nowrap rounded-sm border px-2 py-0.5 text-[11.5px] font-bold uppercase leading-snug tracking-wide'

export const badgeTone = {
  neutral: `${badgeBase} border-line bg-surface-2 text-ink`,
  inst: `${badgeBase} border-primary bg-transparent text-primary`,
  ok: `${badgeBase} border-transparent bg-ok-bg text-ok`,
  warn: `${badgeBase} border-warn-line bg-warn-bg text-warn`,
  err: `${badgeBase} border-transparent bg-err-bg text-err`,
}

export const field ='flex min-w-0 flex-col gap-1.5'
export const label = 'text-[13px] font-semibold text-muted'
export const input =
  'min-h-11 w-full min-w-0 rounded-md border border-line bg-surface px-3 py-2 text-[15px] text-ink placeholder:text-muted'

// Flat card with a hard offset shadow, like a printed block.
export const card = 'rounded-lg border-[1.5px] border-ink/15 bg-surface p-4 shadow-[4px_4px_0_var(--line)] sm:p-6'

export const wrap = 'mx-auto w-full max-w-[820px] px-4'
export const wrapWide = 'mx-auto w-full max-w-[1120px] px-4 sm:px-7'

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ')
}
