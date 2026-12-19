import * as React from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { Camera, ClipboardList, FileText, ListFilter, Plus, Search, ShoppingCart, Truck } from 'lucide-react'
import { toast } from 'sonner'

import { BarcodeScanner } from '@/components/app/BarcodeScanner'
import { InvoiceDetailDialog, invoiceStatus } from '@/components/app/InvoiceDetailDialog'
import { EmptyState, Pill, Screen, ScreenHeader } from '@/components/app/Screen'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { formatDateTime, formatMoney, invoiceRemaining, invoiceTotal, invoiceTypeLabel } from '@/lib/format'
import { useStore } from '@/lib/store'
import type { Invoice } from '@/lib/types'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/invoices')({
  component: InvoicesScreen,
})

const filters = [
  { id: 'all', label: 'الكل' },
  { id: 'sale', label: 'مبيعات' },
  { id: 'purchase', label: 'مشتريات' },
  { id: 'order', label: 'طلبات' },
  { id: 'paid', label: 'مدفوعة' },
  { id: 'unpaid', label: 'غير خالصة' },
] as const
type FilterId = (typeof filters)[number]['id']

const matchFilter = (inv: Invoice, f: FilterId) => {
  switch (f) {
    case 'all':
      return true
    case 'paid':
      return inv.type !== 'order' && invoiceRemaining(inv) <= 0
    case 'unpaid':
      return inv.type !== 'order' && invoiceRemaining(inv) > 0
    default:
      return inv.type === f
  }
}

const typeIcon = { sale: ShoppingCart, purchase: Truck, order: ClipboardList }

function InvoicesScreen() {
  const { invoices, customers } = useStore()
  const navigate = useNavigate()
  const [filter, setFilter] = React.useState<FilterId>('all')
  const [q, setQ] = React.useState('')
  const [fabOpen, setFabOpen] = React.useState(false)
  const [open, setOpen] = React.useState<Invoice | null>(null)
  const [scanOpen, setScanOpen] = React.useState(false)

  const partyName = (inv: Invoice) => customers.find((c) => c.id === inv.customerId)?.name ?? inv.partyName ?? 'زبون عابر'
  const [filterOpen, setFilterOpen] = React.useState(false)
  const list = invoices
    .filter((i) => matchFilter(i, filter))
    .filter((i) => !q.trim() || String(i.number).includes(q.trim()) || partyName(i).includes(q.trim()))

  /** The barcode printed on every invoice holds its number: open that invoice at once (edit / return). */
  const byNumber = React.useCallback(
    (code: string) => (/^\d+$/.test(code.trim()) ? invoices.find((i) => i.number === Number(code.trim())) : undefined),
    [invoices],
  )
  const openByCode = React.useCallback(
    (code: string) => {
      const found = byNumber(code)
      if (found) {
        setQ('')
        setFilter('all')
        setOpen(found)
      } else {
        setQ(code.trim())
        toast.warning('لا توجد فاتورة بهذا الرقم')
      }
    },
    [byNumber],
  )

  return (
    <Screen>
      <ScreenHeader title="الفواتير" />
      <div className="flex flex-col gap-3 px-4 pt-3">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                // a USB / Bluetooth barcode scanner types the number and presses Enter
                if (e.key === 'Enter' && byNumber(q)) {
                  e.preventDefault()
                  openByCode(q)
                }
              }}
              placeholder="بحث برقم الفاتورة أو الاسم"
              className="h-12 ps-10 text-base"
              aria-label="بحث في الفواتير"
            />
          </div>
          <Button variant="outline" className="size-12 shrink-0 rounded-xl" onClick={() => setScanOpen(true)} aria-label="مسح باركود الفاتورة">
            <Camera className="size-6" />
          </Button>
          <DropdownMenu dir="rtl" open={filterOpen} onOpenChange={setFilterOpen}>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="icon-lg"
                className="relative size-12 shrink-0 rounded-xl"
                aria-label={`فرز الفواتير: ${filters.find((f) => f.id === filter)?.label}`}
              >
                <ListFilter className={cn('size-6 transition-transform duration-300 motion-reduce:transition-none', filterOpen && 'rotate-90 scale-90')} />
                {filter !== 'all' && <span className="absolute end-1.5 top-1.5 size-2.5 rounded-full bg-foreground ring-2 ring-background" aria-hidden="true" />}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-48">
              <DropdownMenuLabel>فرز الفواتير</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={filter} onValueChange={(v) => setFilter(v as FilterId)}>
                {filters.map((f) => (
                  <DropdownMenuRadioItem key={f.id} value={f.id} className="h-11 text-base">
                    {f.label}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="flex-1 px-4 pt-2 pb-28">
        {list.length === 0 ? (
          <EmptyState icon={<FileText />} title="لا توجد فواتير" hint="غيّر الفرز أو أضف فاتورة جديدة" />
        ) : (
          <ul className="flex flex-col gap-2">
            {list.map((inv) => {
              const Icon = typeIcon[inv.type]
              const st = invoiceStatus(inv)
              return (
                <li key={inv.id}>
                  <button onClick={() => setOpen(inv)} className="flex w-full items-center gap-3 rounded-2xl border bg-card p-3 text-start hover:border-foreground/30">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-muted">
                      <Icon className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="num font-bold">#{inv.number}</span>
                        <span className="truncate font-semibold">{partyName(inv)}</span>
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {invoiceTypeLabel[inv.type]} · {formatDateTime(inv.date)}
                      </span>
                    </span>
                    <span className="flex flex-col items-end gap-1">
                      <span className="num font-extrabold">{formatMoney(invoiceTotal(inv))}</span>
                      <Pill tone={st.tone} className="text-xs">{st.label}</Pill>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {/* Floating add button with staggered options */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 mx-auto flex w-full max-w-md justify-start p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="pointer-events-auto flex flex-col items-start gap-3">
          {fabOpen &&
            (
              [
                { label: 'فاتورة طلب', icon: ClipboardList, act: () => navigate({ to: '/invoices/new', search: { type: 'order' } }) },
                { label: 'فاتورة مشتريات', icon: Truck, act: () => navigate({ to: '/invoices/new', search: { type: 'purchase' } }) },
                { label: 'فاتورة مبيعات', icon: ShoppingCart, act: () => navigate({ to: '/sale' }) },
              ] as const
            ).map((o, i, arr) => (
              <button
                key={o.label}
                onClick={() => {
                  setFabOpen(false)
                  o.act()
                }}
                style={{ animationDelay: `${(arr.length - 1 - i) * 60}ms` }}
                className="fab-item flex h-12 items-center gap-2 rounded-full border bg-card px-5 text-base font-bold shadow-lg"
              >
                <o.icon className="size-5" /> {o.label}
              </button>
            ))}
          <Button
            onClick={() => setFabOpen((v) => !v)}
            aria-expanded={fabOpen}
            aria-label={fabOpen ? 'إغلاق' : 'إضافة فاتورة'}
            className="size-16 rounded-full shadow-xl"
          >
            <Plus className={cn('size-8 transition-transform motion-reduce:transition-none', fabOpen && 'rotate-45')} strokeWidth={2.5} />
          </Button>
        </div>
      </div>
      {fabOpen && <div className="fixed inset-0 z-20 bg-background/60 backdrop-blur-[1px]" onClick={() => setFabOpen(false)} aria-hidden />}

      <InvoiceDetailDialog invoice={open} onOpenChange={(o) => !o && setOpen(null)} />
      <BarcodeScanner
        open={scanOpen}
        onOpenChange={setScanOpen}
        onDetected={(code) => {
          setScanOpen(false)
          openByCode(code)
        }}
      />
    </Screen>
  )
}
