import { useId } from 'react'

/**
 * A thin zigzag band inspired by imigongo, the geometric cow-dung art of
 * eastern Rwanda: charcoal peaks on a terracotta ground. Decorative only.
 */
export default function Imigongo({ height = 8, className }: { height?: number; className?: string }) {
  // useId output can contain characters that break url(#...), so keep it plain.
  const id = `imigongo-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const h = height
  return (
    <svg aria-hidden="true" focusable="false" width="100%" height={h} className={`block ${className ?? ''}`}>
      <defs>
        <pattern id={id} width={h * 2} height={h} patternUnits="userSpaceOnUse">
          <rect width={h * 2} height={h} fill="var(--primary)" />
          <path d={`M0 ${h} L${h} 0 L${h * 2} ${h} Z`} fill="var(--ink)" />
        </pattern>
      </defs>
      <rect width="100%" height={h} fill={`url(#${id})`} />
    </svg>
  )
}
