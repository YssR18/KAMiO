import * as React from 'react'

import { cn } from '@/lib/utils'

/** Profile card in the Uiverse "light-otter-66" style. `tone` only changes its colour. */
export function ProfileCard({ tone = 'navy', className, children }: { tone?: 'navy' | 'green'; className?: string; children: React.ReactNode }) {
  const style =
    tone === 'green'
      ? ({ '--ucard-from': 'rgb(12, 52, 44)', '--ucard-to': 'rgb(26, 94, 76)' } as React.CSSProperties)
      : undefined
  return (
    <section className={cn('ucard m-4 p-5', className)} style={style}>
      {children}
    </section>
  )
}
