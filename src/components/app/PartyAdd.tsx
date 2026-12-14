import * as React from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from '@tanstack/react-router'
import { Plus, Truck, UserPlus } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/**
 * "+" button for the header. On press the button glides to the middle of the screen, the background blurs
 * and two cards open from its sides: one to add a customer, one to add a supplier.
 */
export function PartyAdd({ onAddSupplier }: { onAddSupplier: () => void }) {
  const navigate = useNavigate()
  const btn = React.useRef<HTMLButtonElement>(null)
  const [open, setOpen] = React.useState(false)
  const [shown, setShown] = React.useState(false) // second step, so the CSS transitions run
  const [from, setFrom] = React.useState({ x: 0, y: 0 })

  const openIt = () => {
    const r = btn.current?.getBoundingClientRect()
    if (r) setFrom({ x: r.left + r.width / 2 - window.innerWidth / 2, y: r.top + r.height / 2 - window.innerHeight / 2 })
    setOpen(true)
    requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)))
  }
  const close = () => {
    setShown(false)
    window.setTimeout(() => setOpen(false), 350)
  }
  const choose = (fn: () => void) => {
    setShown(false)
    window.setTimeout(() => {
      setOpen(false)
      fn()
    }, 250)
  }

  return (
    <>
      <Button ref={btn} size="icon-lg" className={cn('rounded-xl', open && 'invisible')} onClick={openIt} aria-label="إضافة عميل أو مورد">
        <Plus className="size-6" />
      </Button>
      {open && createPortal(
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="إضافة عميل أو مورد">
          <button
            type="button"
            aria-label="إغلاق"
            onClick={close}
            className={cn('absolute inset-0 bg-background/50 transition-all duration-300 motion-reduce:transition-none', shown ? 'backdrop-blur-md' : 'backdrop-blur-none bg-transparent')}
          />
          {/* The button itself, travelling to the centre */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span
              className="flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg transition-transform duration-500 ease-out motion-reduce:transition-none"
              style={{ transform: shown ? 'translate(0,0) rotate(135deg)' : `translate(${from.x}px, ${from.y}px)` }}
            >
              <Plus className="size-7" />
            </span>
          </div>
          <div className="pointer-events-none absolute inset-x-0 top-1/2 mt-12 flex justify-center gap-3 px-4">
            <Card shown={shown} side={1} icon={<UserPlus className="size-8" />} title="عميل" hint="حساب وديون" onClick={() => choose(() => void navigate({ to: '/customers/new' }))} />
            <Card shown={shown} side={-1} icon={<Truck className="size-8" />} title="مورد" hint="مشتريات وتوريد" onClick={() => choose(onAddSupplier)} />
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}

function Card({ shown, side, icon, title, hint, onClick }: { shown: boolean; side: 1 | -1; icon: React.ReactNode; title: string; hint: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="pointer-events-auto flex w-40 flex-col items-center gap-2 rounded-3xl border-2 bg-card p-5 shadow-xl transition-all duration-500 ease-out motion-reduce:transition-none"
      style={{ opacity: shown ? 1 : 0, transform: shown ? 'translateX(0) scale(1)' : `translateX(${side * 60}%) scale(0.6)` }}
    >
      <span className="flex size-14 items-center justify-center rounded-2xl bg-muted">{icon}</span>
      <span className="text-xl font-extrabold">{title}</span>
      <span className="text-xs text-muted-foreground">{hint}</span>
    </button>
  )
}
