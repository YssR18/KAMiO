import * as React from 'react'
import { createFileRoute, useNavigate, useRouter } from '@tanstack/react-router'
import { Camera, Check, Plus, Search, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'

import { BarcodeScanner } from '@/components/app/BarcodeScanner'
import { Calculator } from '@/components/app/Calculator'
import { ProductDialog } from '@/components/app/ProductDialog'
import { Screen, ScreenHeader } from '@/components/app/Screen'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { formatDate, formatMoney, invoiceRemaining, invoiceTypeLabel } from '@/lib/format'
import { useStore } from '@/lib/store'
import type { InvoiceItem, Product } from '@/lib/types'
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
  const [scanOpen, setScanOpen] = React.useState(false)
  const [newProductOpen, setNewProductOpen] = React.useState(false)

  const label = invoiceTypeLabel[type]
  const total = items.reduce((s, it) => s + it.quantity * it.price, 0)
  const totalQty = items.reduce((s, it) => s + it.quantity, 0)
  const nextNumber = Math.max(1000, ...invoices.map((i) => i.number)) + 1

  // Suggestions for the party field. A purchase invoice offers suppliers only (registered ones + names used on earlier
  // purchases); an order invoice keeps offering both.
  const suppliersOnly = type === 'purchase'
  const supplierNames = React.useMemo(() => [...new Set([...suppliers.map((s) => s.name), ...invoices.filter((i) => i.type === 'purchase' && i.partyName).map((i) => i.partyName as string)])], [invoices, suppliers])
  const q = partyQ.trim()
  const customerHits = q && !suppliersOnly ? customers.filter((c) => c.name.includes(q) || c.phone.includes(q)).slice(0, 5) : []
  const supplierHits = q ? supplierNames.filter((n) => n.includes(q) && (suppliersOnly || !customers.some((c) => c.name === n))).slice(0, 5) : []
  const isKnownParty = supplierNames.includes(q) || (!suppliersOnly && customers.some((c) => c.name === q))

  const supplierOwed = (name: string) =>
    invoices.filter((i) => i.type === 'purchase' && i.partyName === name).reduce((s, i) => s + invoiceRemaining(i), 0)

  const productHits = productQ.trim()
    ? products.filter((p) => p.name.includes(productQ.trim()) || p.barcode.includes(productQ.trim())).slice(0, 8)
    : []

  const addProductObj = (p: Product) => {
    setItems((l) =>
      l.some((x) => x.productId === p.id)
        ? l.map((x) => (x.productId === p.id ? { ...x, quantity: x.quantity + 1 } : x))
        : [...l, { productId: p.id, name: p.name, quantity: 1, price: type === 'purchase' ? p.buyPrice : p.prices[0] }],
    )
    setProductQ('')
  }
  const addProduct = (id: string) => {
    const p = products.find((x) => x.id === id)
    if (p) addProductObj(p)
  }
  const onScanned = (code: string) => {
    setScanOpen(false)
    const p = products.find((x) => x.barcode === code)
    if (p) addProductObj(p)
    else {
      setProductQ(code)
      toast.warning('منتج غير مسجل بهذا الكودبار')
    }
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
          <h2 className="text-sm font-bold text-muted-foreground">{suppliersOnly ? 'المورد' : 'العميل أو المورد'}</h2>
          {party ? (
            <div className="grid grid-cols-2 gap-2">
              {/* account card (compact) */}
              <div className="flex min-w-0 flex-col gap-1.5 rounded-2xl border bg-card p-3">
                <div className="flex items-start gap-1">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold">{party.name}</p>
                    <p className="num truncate text-xs text-muted-foreground">{customer ? customer.phone || 'بدون هاتف' : 'مورد'}</p>
                  </div>
                  <Button variant="ghost" size="icon" className="-me-1 -mt-1 size-8" aria-label="تغيير" onClick={() => { setParty(null); setPartyQ('') }}>
                    <X className="size-4" />
                  </Button>
                </div>
                <div className="rounded-lg bg-muted px-2.5 py-1.5">
                  <p className="text-[11px] text-muted-foreground">
                    {customer ? (balance > 0 ? 'عليه لك' : balance < 0 ? 'له عندك' : 'الحساب') : 'المتبقي له عليك'}
                  </p>
                  <p className={cn('num text-base font-extrabold', balance > 0 ? 'text-danger' : 'text-success')}>{formatMoney(Math.abs(balance))}</p>
                </div>
              </div>
              {/* invoice info card */}
              <div className="flex min-w-0 flex-col justify-between gap-1 rounded-2xl border bg-card p-3 text-sm">
                <p className="truncate font-bold">{label}</p>
                <dl className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 text-xs">
                  <dt className="text-muted-foreground">الرقم</dt>
                  <dd className="num text-end font-semibold">{nextNumber}</dd>
                  <dt className="text-muted-foreground">التاريخ</dt>
                  <dd className="num text-end font-semibold">{formatDate(new Date().toISOString())}</dd>
                  <dt className="text-muted-foreground">الأصناف</dt>
                  <dd className="num text-end font-semibold">{items.length}</dd>
                  <dt className="text-muted-foreground">الكمية</dt>
                  <dd className="num text-end font-semibold">{totalQty}</dd>
                </dl>
              </div>
            </div>
          ) : (
            <div className="relative">
              <Search className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
              <Input value={partyQ} onChange={(e) => setPartyQ(e.target.value)} placeholder={suppliersOnly ? 'اكتب اسم المورد' : 'اكتب اسم العميل أو المورد'} className="h-12 ps-10 text-base" aria-label={suppliersOnly ? 'اسم المورد' : 'اسم العميل أو المورد'} />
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
                  {!isKnownParty && (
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
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
              <Input value={productQ} onChange={(e) => setProductQ(e.target.value)} placeholder="اكتب اسم المنتج أو الباركود" className="h-12 ps-10 text-base" aria-label="بحث عن منتج" />
            </div>
            <Button variant="outline" className="size-12 rounded-xl" onClick={() => setScanOpen(true)} aria-label="قراءة الكودبار بالكاميرا">
              <Camera className="size-6" />
            </Button>
            <Button className="size-12 rounded-xl" onClick={() => setNewProductOpen(true)} aria-label="إضافة منتج جديد">
              <Plus className="size-6" />
            </Button>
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

      <BarcodeScanner open={scanOpen} onOpenChange={setScanOpen} onDetected={onScanned} />
      <ProductDialog value={newProductOpen ? 'new' : null} onClose={() => setNewProductOpen(false)} onSaved={addProductObj} />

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
