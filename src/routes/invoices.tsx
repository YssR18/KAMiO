import * as React from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { ClipboardList, FileText, ListFilter, Plus, Search, ShoppingCart, Trash2, Truck, X } from 'lucide-react'
import { toast } from 'sonner'

import { InvoiceDetailDialog, invoiceStatus } from '@/components/app/InvoiceDetailDialog'
import { EmptyState, Pill, Screen, ScreenHeader } from '@/components/app/Screen'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { formatDateTime, formatMoney, invoiceRemaining, invoiceTotal, invoiceTypeLabel } from '@/lib/format'
import { useStore } from '@/lib/store'
import type { Invoice, InvoiceItem } from '@/lib/types'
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
  const [newType, setNewType] = React.useState<'purchase' | 'order' | null>(null)
  const [open, setOpen] = React.useState<Invoice | null>(null)

  const partyName = (inv: Invoice) => customers.find((c) => c.id === inv.customerId)?.name ?? inv.partyName ?? 'زبون عابر'
  const [filterOpen, setFilterOpen] = React.useState(false)
  const list = invoices
    .filter((i) => matchFilter(i, filter))
    .filter((i) => !q.trim() || String(i.number).includes(q.trim()) || partyName(i).includes(q.trim()))

  return (
    <Screen>
      <ScreenHeader title="الفواتير" />
      <div className="flex flex-col gap-3 px-4 pt-3">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="بحث برقم الفاتورة أو الاسم" className="h-12 ps-10 text-base" aria-label="بحث في الفواتير" />
          </div>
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
                { label: 'فاتورة طلب', icon: ClipboardList, act: () => setNewType('order') },
                { label: 'فاتورة مشتريات', icon: Truck, act: () => setNewType('purchase') },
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
      <NewInvoiceSheet type={newType} onClose={() => setNewType(null)} />
    </Screen>
  )
}

/** Quick form for purchase (from a supplier) and order invoices */
function NewInvoiceSheet({ type, onClose }: { type: 'purchase' | 'order' | null; onClose: () => void }) {
  const { products, customers, saveInvoice } = useStore()
  const [party, setParty] = React.useState('')
  const [customerId, setCustomerId] = React.useState<string>('')
  const [items, setItems] = React.useState<InvoiceItem[]>([])
  const [q, setQ] = React.useState('')
  const [paid, setPaid] = React.useState('')

  React.useEffect(() => {
    setParty('')
    setCustomerId('')
    setItems([])
    setQ('')
    setPaid('')
  }, [type])

  const results = q.trim() ? products.filter((p) => p.name.includes(q.trim()) || p.barcode.includes(q.trim())).slice(0, 5) : []
  const total = items.reduce((s, it) => s + it.quantity * it.price, 0)
  const canSave = items.length > 0 && (type === 'purchase' ? party.trim() : customerId)

  return (
    <Sheet open={type !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="bottom" className="mx-auto max-h-[92dvh] max-w-md overflow-y-auto rounded-t-3xl">
        <SheetHeader>
          <SheetTitle className="text-xl">{type === 'purchase' ? 'فاتورة مشتريات جديدة' : 'فاتورة طلب جديدة'}</SheetTitle>
          <SheetDescription>{type === 'purchase' ? 'المنتجات المشتراة تُضاف إلى المخزون' : 'طلب عميل يُجهَّز لاحقاً'}</SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-4 px-4 pb-6">
          {type === 'purchase' ? (
            <div className="flex flex-col gap-2">
              <Label htmlFor="supplier">المورد</Label>
              <Input id="supplier" value={party} onChange={(e) => setParty(e.target.value)} placeholder="اسم المورد" className="h-12 text-base" />
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <Label>العميل</Label>
              <div className="flex flex-wrap gap-2">
                {customers.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setCustomerId(c.id)}
                    className={cn('h-10 rounded-full border-2 px-3 text-sm font-semibold', customerId === c.id ? 'border-foreground bg-primary text-primary-foreground' : 'text-muted-foreground')}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="إضافة منتج" className="h-12 ps-10 text-base" aria-label="بحث عن منتج" />
            {results.length > 0 && (
              <ul className="absolute inset-x-0 top-13 z-10 rounded-xl border bg-popover p-1 shadow-lg">
                {results.map((p) => (
                  <li key={p.id}>
                    <button
                      className="flex w-full justify-between rounded-lg px-3 py-2 text-start hover:bg-accent"
                      onClick={() => {
                        setItems((l) =>
                          l.some((x) => x.productId === p.id)
                            ? l.map((x) => (x.productId === p.id ? { ...x, quantity: x.quantity + 1 } : x))
                            : [...l, { productId: p.id, name: p.name, quantity: 1, price: type === 'purchase' ? p.buyPrice : p.prices[0] }],
                        )
                        setQ('')
                      }}
                    >
                      <span className="font-semibold">{p.name}</span>
                      <span className="num text-sm">{formatMoney(type === 'purchase' ? p.buyPrice : p.prices[0])}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {items.length > 0 && (
            <ul className="divide-y rounded-xl border">
              {items.map((it) => (
                <li key={it.productId} className="flex items-center gap-2 px-3 py-2">
                  <span className="flex-1 text-sm font-semibold">{it.name}</span>
                  <Input
                    aria-label="الكمية"
                    inputMode="decimal"
                    value={it.quantity}
                    onChange={(e) => setItems((l) => l.map((x) => (x.productId === it.productId ? { ...x, quantity: Number(e.target.value) || 0 } : x)))}
                    className="num h-9 w-16 text-center"
                  />
                  <span className="text-muted-foreground">
                    <X className="size-3.5" />
                  </span>
                  <Input
                    aria-label="السعر"
                    inputMode="decimal"
                    value={it.price}
                    onChange={(e) => setItems((l) => l.map((x) => (x.productId === it.productId ? { ...x, price: Number(e.target.value) || 0 } : x)))}
                    className="num h-9 w-20 text-center"
                  />
                  <button aria-label={`حذف ${it.name}`} className="p-1 text-danger" onClick={() => setItems((l) => l.filter((x) => x.productId !== it.productId))}>
                    <Trash2 className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="flex items-center justify-between rounded-xl bg-muted px-4 py-3">
            <span className="text-muted-foreground">الإجمالي</span>
            <span className="num text-xl font-extrabold">{formatMoney(total)}</span>
          </div>
          {type === 'purchase' && (
            <div className="flex flex-col gap-2">
              <Label htmlFor="paid">المبلغ المدفوع للمورد</Label>
              <Input id="paid" inputMode="decimal" value={paid} onChange={(e) => setPaid(e.target.value)} placeholder="0" className="num h-12 text-base" />
            </div>
          )}
          <Button
            disabled={!canSave}
            className="h-14 text-lg font-bold"
            onClick={() => {
              if (!type) return
              const inv = saveInvoice({
                type,
                customerId: type === 'order' ? customerId : undefined,
                partyName: type === 'purchase' ? party.trim() : undefined,
                items,
                discount: 0,
                paid: type === 'purchase' ? Math.min(total, Number(paid) || 0) : 0,
                priceLevel: 1,
              })
              toast.success(`تم حفظ ${invoiceTypeLabel[type]} رقم ${inv.number}`)
              onClose()
            }}
          >
            حفظ الفاتورة
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
