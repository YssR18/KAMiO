import * as React from 'react'
import { createFileRoute, useNavigate, useRouter } from '@tanstack/react-router'
import { Check, Search, Trash2, User, X } from 'lucide-react'
import { toast } from 'sonner'

import { Calculator } from '@/components/app/Calculator'
import { Pill, Screen, ScreenHeader } from '@/components/app/Screen'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { debtTone, formatMoney, invoiceRemaining, invoiceTypeLabel } from '@/lib/format'
import { useStore } from '@/lib/store'
import type { InvoiceItem } from '@/lib/types'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/invoices_/new')({
  validateSearch: (s: Record<string, unknown>): { type: 'purchase' | 'order' } => ({ type: s.type === 'purchase' ? 'purchase' : 'order' }),
  component: NewInvoiceScreen,
})

interface Party {
  customerId?: string
  name: string
}

function NewInvoiceScreen() {
  const { type } = Route.useSearch()
  const navigate = useNavigate()
  const router = useRouter()
  const { products, customers, suppliers, invoices, saveInvoice, customerBalance } = useStore()
  const [partyQ, setPartyQ] = React.useState('')
  const [party, setParty] = React.useState<Party | null>(null)
  const [productQ, setProductQ] = React.useState('')
  const [items, setItems] = React.useState<InvoiceItem[]>([])
  const [confirmOpen, setConfirmOpen] = React.useState(false)

  const label = invoiceTypeLabel[type]
  const total = items.reduce((s, it) => s + it.quantity * it.price, 0)

  // Suggestions for the customer / supplier field: registered customers + suppliers from earlier purchases
  const supplierNames = React.useMemo(() => [...new Set([...suppliers.map((s) => s.name), ...invoices.filter((i) => i.type === 'purchase' && i.partyName).map((i) => i.partyName as string)])], [invoices, suppliers])
  const q = partyQ.trim()
  const customerHits = q ? customers.filter((c) => c.name.includes(q) || c.phone.includes(q)).slice(0, 5) : []
  const supplierHits = q ? supplierNames.filter((n) => n.includes(q) && !customers.some((c) => c.name === n)).slice(0, 5) : []

  const supplierOwed = (name: string) =>
    invoices.filter((i) => i.type === 'purchase' && i.partyName === name).reduce((s, i) => s + invoiceRemaining(i), 0)

  const productHits = productQ.trim()
    ? products.filter((p) => p.name.includes(productQ.trim()) || p.barcode.includes(productQ.trim())).slice(0, 8)
    : []

  const addProduct = (id: string) => {
    const p = products.find((x) => x.id === id)
    if (!p) return
    setItems((l) =>
      l.some((x) => x.productId === id)
        ? l.map((x) => (x.productId === id ? { ...x, quantity: x.quantity + 1 } : x))
        : [...l, { productId: id, name: p.name, quantity: 1, price: type === 'purchase' ? p.buyPrice : p.prices[0] }],
    )
    setProductQ('')
  }
  const patch = (id: string, f: Partial<InvoiceItem>) => setItems((l) => l.map((x) => (x.productId === id ? { ...x, ...f } : x)))

  const save = (settled: boolean) => {
    if (!party) return
    const inv = saveInvoice({
      type,
      customerId: party.customerId,
      partyName: party.customerId ? undefined : party.name,
      items: items.filter((i) => i.quantity > 0),
      discount: 0,
      paid: settled ? total : 0,
      priceLevel: 1,
    })
    toast.success(`تم حفظ ${label} رقم ${inv.number}`)
    setConfirmOpen(false)
    if (router.history.canGoBack()) router.history.back()
    else void navigate({ to: '/invoices', replace: true })
  }

  const customer = party?.customerId ? customers.find((c) => c.id === party.customerId) : undefined
  const balance = customer ? customerBalance(customer.id) : party ? supplierOwed(party.name) : 0

  return (
    <Screen>
      <ScreenHeader title={`${label} جديدة`} back="/invoices" actions={<Calculator />} />
      <div className="flex flex-1 flex-col gap-4 p-4 pb-48">
        {/* 1. Customer / supplier */}
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-bold text-muted-foreground">{type === 'purchase' ? 'المورد أو العميل' : 'العميل أو المورد'}</h2>
          {party ? (
            <div className="flex flex-col gap-2 rounded-2xl border bg-card p-4">
              <div className="flex items-start gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-muted">
                  <User className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-lg font-bold">{party.name}</p>
                  <p className="num text-sm text-muted-foreground">{customer ? customer.phone || 'بدون هاتف' : 'مورد'}</p>
                  {customer?.address && <p className="truncate text-sm text-muted-foreground">{customer.address}</p>}
                </div>
                <Button variant="ghost" size="icon" aria-label="تغيير" onClick={() => { setParty(null); setPartyQ('') }}>
                  <X className="size-5" />
                </Button>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-muted px-3 py-2.5">
                <span className="text-sm text-muted-foreground">
                  {customer ? (balance > 0 ? 'عليه لك' : balance < 0 ? 'له عندك' : 'الحساب') : 'المتبقي له عليك'}
                </span>
                <span className="flex items-center gap-2">
                  <span className={cn('num text-xl font-extrabold', balance > 0 ? 'text-danger' : 'text-success')}>{formatMoney(Math.abs(balance))}</span>
                  {customer && <Pill tone={debtTone(customer, balance).tone} className="text-xs">{debtTone(customer, balance).label}</Pill>}
                </span>
              </div>
            </div>
          ) : (
            <div className="relative">
              <Search className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
              <Input value={partyQ} onChange={(e) => setPartyQ(e.target.value)} placeholder="اكتب اسم العميل أو المورد" className="h-12 ps-10 text-base" aria-label="اسم العميل أو المورد" />
              {q && (
                <ul className="mt-2 divide-y overflow-hidden rounded-xl border bg-popover">
                  {customerHits.map((c) => (
                    <li key={c.id}>
                      <button className="flex w-full items-center justify-between px-3 py-3 text-start hover:bg-accent" onClick={() => setParty({ customerId: c.id, name: c.name })}>
                        <span className="font-semibold">{c.name}</span>
                        <span className="num text-sm text-muted-foreground">{c.phone}</span>
                      </button>
                    </li>
                  ))}
                  {supplierHits.map((n) => (
                    <li key={n}>
                      <button className="flex w-full items-center justify-between px-3 py-3 text-start hover:bg-accent" onClick={() => setParty({ name: n })}>
                        <span className="font-semibold">{n}</span>
                        <span className="text-sm text-muted-foreground">مورد</span>
                      </button>
                    </li>
                  ))}
                  {!customers.some((c) => c.name === q) && !supplierNames.includes(q) && (
                    <li>
                      <button className="w-full px-3 py-3 text-start font-semibold text-primary hover:bg-accent" onClick={() => setParty({ name: q })}>
                        استخدام «{q}» كمورد جديد
                      </button>
                    </li>
                  )}
                </ul>
              )}
            </div>
          )}
        </section>

        {/* 2. Products: results appear with every typed character */}
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-bold text-muted-foreground">المنتجات</h2>
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
            <Input value={productQ} onChange={(e) => setProductQ(e.target.value)} placeholder="اكتب اسم المنتج أو الباركود" className="h-12 ps-10 text-base" aria-label="بحث عن منتج" />
          </div>
          {productQ.trim() && (
            <ul className="divide-y overflow-hidden rounded-xl border bg-popover">
              {productHits.length === 0 && <li className="px-3 py-3 text-sm text-muted-foreground">لا يوجد منتج مشابه</li>}
              {productHits.map((p) => (
                <li key={p.id}>
                  <button className="flex w-full items-center justify-between px-3 py-3 text-start hover:bg-accent" onClick={() => addProduct(p.id)}>
                    <span className="font-semibold">{p.name}</span>
                    <span className="num text-sm text-muted-foreground">{formatMoney(type === 'purchase' ? p.buyPrice : p.prices[0])}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 3. Lines: name, quantity, price, line total */}
        {items.length > 0 && (
          <ul className="flex flex-col gap-2">
            {items.map((it) => (
              <li key={it.productId} className="flex flex-col gap-2 rounded-2xl border bg-card p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-bold">{it.name}</span>
                  <button aria-label={`حذف ${it.name}`} className="p-1 text-danger" onClick={() => setItems((l) => l.filter((x) => x.productId !== it.productId))}>
                    <Trash2 className="size-5" />
                  </button>
                </div>
                <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
                  <label className="flex flex-col gap-1 text-xs text-muted-foreground">
                    الكمية
                    <Input inputMode="decimal" value={it.quantity || ''} onChange={(e) => patch(it.productId, { quantity: Number(e.target.value) || 0 })} className="num h-11 text-center text-base" />
                  </label>
                  <label className="flex flex-col gap-1 text-xs text-muted-foreground">
                    السعر
                    <Input inputMode="decimal" value={it.price || ''} onChange={(e) => patch(it.productId, { price: Number(e.target.value) || 0 })} className="num h-11 text-center text-base" />
                  </label>
                  <div className="flex min-w-20 flex-col items-end gap-1 text-xs text-muted-foreground">
                    المجموع
                    <span className="num flex h-11 items-center text-lg font-extrabold text-foreground">{formatMoney(it.quantity * it.price)}</span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Total card + confirm */}
      <div className="fixed inset-x-0 bottom-0 z-20 mx-auto w-full max-w-md border-t bg-background p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="mb-3 flex items-center justify-between rounded-2xl bg-muted px-4 py-3">
          <span className="text-muted-foreground">المجموع</span>
          <span className="num text-2xl font-extrabold">{formatMoney(total)}</span>
        </div>
        <Button className="h-14 w-full text-lg font-bold" disabled={!party || items.length === 0 || total <= 0} onClick={() => setConfirmOpen(true)}>
          <Check className="size-5" /> تأكيد
        </Button>
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="max-w-sm" showCloseButton={false}>
          <DialogHeader>
            <DialogTitle className="text-xl">{label}</DialogTitle>
            <DialogDescription>
              {party?.name} · المجموع <span className="num font-bold">{formatMoney(total)}</span>
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <Button className="h-14 bg-success text-lg font-bold text-white hover:bg-success/90" onClick={() => save(true)}>
              خالص
            </Button>
            <Button variant="outline" className="h-14 border-danger text-lg font-bold text-danger hover:bg-danger-soft" onClick={() => save(false)}>
              غير خالص
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Screen>
  )
}
