import { Link, useRouter } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'

import appIcon from '@/assets/app-icon.png'
import { cn } from '@/lib/utils'

/** Phone-width page container used by every screen */
export function Screen({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className="min-h-dvh bg-muted/40">
      {/* covers the status-bar area so scrolled content never shows under the clock/battery */}
      <div aria-hidden className="fixed inset-x-0 top-0 z-30 bg-background" style={{ height: 'var(--app-top)' }} />
      <div style={{ paddingTop: 'var(--app-top)' }} className={cn('relative mx-auto flex min-h-dvh w-full max-w-md flex-col bg-background sm:border-x', className)}>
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
  const router = useRouter()
  return (
    <header className="sticky top-[var(--app-top)] z-20 flex h-16 items-center gap-2 border-b bg-background/95 px-3 backdrop-blur">
      {back && (
        <Link
          to={back}
          onClick={(e) => {
            // go back in history so the list keeps its tab, filter and scroll position
            if (router.history.canGoBack()) {
              e.preventDefault()
              router.history.back()
            }
          }}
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

/** The shop's logo, shown on the login and home screens */
export function AppIcon({ className }: { className?: string }) {
  return <img src={appIcon} alt="شعار التطبيق" className={cn('rounded-[28%] object-cover shadow-sm', className)} />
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
