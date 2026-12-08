import { Link } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'

import { cn } from '@/lib/utils'

/** Phone-width page container used by every screen */
export function Screen({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className="min-h-dvh bg-muted/40">
      <div className={cn('relative mx-auto flex min-h-dvh w-full max-w-md flex-col bg-background sm:border-x', className)}>
        {children}
      </div>
    </div>
  )
}

export function ScreenHeader({
  title,
  back = '/home',
  actions,
}: {
  title: string
  back?: '/home' | '/customers' | '/invoices' | null
  actions?: React.ReactNode
}) {
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-2 border-b bg-background/95 px-3 backdrop-blur">
      {back && (
        <Link
          to={back}
          aria-label="رجوع"
          className="flex size-11 items-center justify-center rounded-xl hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowRight className="size-6" />
        </Link>
      )}
      <h1 className="flex-1 truncate text-xl font-bold">{title}</h1>
      {actions && <div className="flex items-center gap-1">{actions}</div>}
    </header>
  )
}

/** Placeholder for the app icon the owner will supply */
export function AppIcon({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'flex items-center justify-center rounded-[28%] bg-primary text-primary-foreground shadow-sm',
        className,
      )}
      aria-label="أيقونة التطبيق"
      role="img"
    >
      <svg viewBox="0 0 48 48" className="size-1/2" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8 18h32l-3 20a3 3 0 0 1-3 2.6H14a3 3 0 0 1-3-2.6Z" />
        <path d="M17 18v-4a7 7 0 0 1 14 0v4" />
        <path d="m18.5 29 4 4 7.5-8" />
      </svg>
    </div>
  )
}

export type Tone = 'success' | 'danger' | 'warning' | 'neutral'

const toneClass: Record<Tone, string> = {
  success: 'bg-success-soft text-success',
  danger: 'bg-danger-soft text-danger',
  warning: 'bg-warning-soft text-warning',
  neutral: 'bg-muted text-muted-foreground',
}

export function Pill({ tone, children, className }: { tone: Tone; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-semibold', toneClass[tone], className)}>
      {children}
    </span>
  )
}

export const toneText: Record<Tone, string> = {
  success: 'text-success',
  danger: 'text-danger',
  warning: 'text-warning',
  neutral: 'text-foreground',
}

export function EmptyState({ icon, title, hint }: { icon: React.ReactNode; title: string; hint?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center text-muted-foreground">
      <div className="mb-1 flex size-16 items-center justify-center rounded-2xl bg-muted [&_svg]:size-8">{icon}</div>
      <p className="text-lg font-semibold text-foreground">{title}</p>
      {hint && <p className="text-sm">{hint}</p>}
    </div>
  )
}
