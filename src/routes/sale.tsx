import * as React from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import {
  Camera,
  Check,
  ArrowRight,
  Boxes,
  Minus,
  PackageSearch,
  Pencil,
  Plus,
  Printer,
  Search,
  Share2,
  Trash2,
  UserRound,
  X,
} from 'lucide-react'
import { toast } from 'sonner'

import { BarcodeScanner } from '@/components/app/BarcodeScanner'
import { Calculator } from '@/components/app/Calculator'
import { QuickCustomerDialog } from '@/components/app/QuickCustomerDialog'
import { EmptyState, Pill, Screen } from '@/components/app/Screen'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { formatDateTime, formatMoney, formatNumber, invoiceRemaining, invoiceTotal } from '@/lib/format'
import { invoiceMessage, printInvoice, reportPrint, shareOnWhatsApp } from '@/lib/share'
import { useStore } from '@/lib/store'
import type { Customer, Invoice, InvoiceItem, PriceLevel, Product } from '@/lib/types'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/sale')({
  component: SaleScreen,
})

type MenuAction = 'reprint' | 'delete' | 'edit'

function SaleScreen() {
  const store = useStore()
  const { products, customers, invoices, customerBalance, settings, editingInvoiceId, setEditingInvoice } = store

  const [customer, setCustomer] = React.useState<Customer | null>(null)
  const [level, setLevel] = React.useState<PriceLevel>(1)
  const [items, setItems] = React.useState<InvoiceItem[]>([])
  const [scanOpen, setScanOpen] = React.useState(false)
  const [pickerOpen, setPickerOpen] = React.useState(false)
  const [confirmOpen, setConfirmOpen] = React.useState(false)
  const [menuAction, setMenuAction] = React.useState<MenuAction | null>(null)
  const [toDelete, setToDelete] = React.useState<Invoice | null>(null)
  const [infoId, setInfoId] = React.useState<string | null>(null)

  const editing = editingInvoiceId ? invoices.find((i) => i.id === editingInvoiceId) : undefined

  // Load an invoice into the screen when editing
  React.useEffect(() => {
    if (!editing) return
    setItems(editing.items)
    setLevel(editing.priceLevel)
    setCustomer(customers.find((c) => c.id === editing.customerId) ?? null)
    // only when the edited invoice changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingInvoiceId])

  const total = items.reduce((s, it) => s + it.quantity * it.price, 0)
  const rawBalance = customer ? customerBalance(customer.id) : 0
  // When editing, the invoice's own remaining amount is already in the balance
  const oldBalance = editing ? rawBalance - invoiceRemaining(editing) : rawBalance

  const addProduct = (p: Product) => {
    setItems((list) => {
      const found = list.find((it) => it.productId === p.id)
      if (found) return list.map((it) => (it.productId === p.id ? { ...it, quantity: it.quantity + 1 } : it))
      return [...list, { productId: p.id, name: p.name, quantity: 1, price: p.prices[level - 1] }]
    })
    if (p.quantity <= 0) toast.warning(`${p.name}: الكمية في المخزون نفدت`)
  }

  const changeLevel = (l: PriceLevel) => {
    setLevel(l)
    setItems((list) =>
      list.map((it) => {
        const p = products.find((x) => x.id === it.productId)
        return p ? { ...it, price: p.prices[l - 1] } : it
      }),
    )
  }

  const onScanned = React.useCallback(
    (code: string) => {
      const p = products.find((x) => x.barcode === code)
      setScanOpen(false)
      if (p) {
        addProduct(p)
        toast.success(`أضيف: ${p.name}`)
      } else toast.error(`لا يوجد منتج بالكودبار ${code}`)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [products, level],
  )

  const resetSale = () => {
    setItems([])
    setCustomer(null)
    setLevel(1)
    setEditingInvoice(null)
  }

  const recentSales = invoices.filter((i) => i.type === 'sale').slice(0, 30)

  const pickInvoice = (inv: Invoice) => {
    const action = menuAction
    setMenuAction(null)
    if (action === 'reprint') {
      const c = customers.find((x) => x.id === inv.customerId)
      void reportPrint(printInvoice(inv, c, settings.printer))
    } else if (action === 'edit') {
      setEditingInvoice(inv.id)
      toast.warning(`تعديل الفاتورة رقم ${inv.number}`)
    } else if (action === 'delete') {
      setToDelete(inv)
    }
  }

  return (
    <Screen>
      {editing && (
        <div className="flex items-center justify-between gap-2 bg-warning-soft px-4 py-2 text-warning">
          <span className="text-sm font-semibold">أنت تعدّل فاتورة محفوظة</span>
          <Button size="sm" variant="ghost" className="text-warning" onClick={resetSale}>
            إلغاء التعديل
          </Button>
        </div>
      )}

      {/* Back arrow + customer + invoices menu */}
      <div className="flex items-center gap-2 px-3 pt-3">
        <Link
          to="/home"
          aria-label="رجوع"
          className="flex size-11 shrink-0 items-center justify-center rounded-xl border hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowRight className="size-6" />
        </Link>
        <CustomerSearch customers={customers} value={customer} onChange={setCustomer} balanceOf={customerBalance} />
        <Calculator />
        <DropdownMenu dir="rtl">
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="icon-lg" className="shrink-0 rounded-xl" aria-label="قائمة الفواتير">
              <svg viewBox="0 0 32 32" className="hamburger-svg" aria-hidden="true">
                <path
                  className="hamburger-line hamburger-line-top-bottom"
                  d="M27 10 13 10C10.8 10 9 8.2 9 6 9 3.5 10.8 2 13 2 15.2 2 17 3.8 17 6L17 26C17 28.2 18.8 30 21 30 23.2 30 25 28.2 25 26 25 23.8 23.2 22 21 22L7 22"
                />
                <path className="hamburger-line" d="M7 16 27 16" />
              </svg>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuItem className="h-11 text-base" onSelect={() => setMenuAction('reprint')}>
              <Printer className="size-5" /> إعادة طباعة الفاتورة
            </DropdownMenuItem>
            <DropdownMenuItem className="h-11 text-base" onSelect={() => setMenuAction('edit')}>
              <Pencil className="size-5" /> تعديل فاتورة
            </DropdownMenuItem>
            <DropdownMenuItem className="h-11 text-base text-danger focus:text-danger" onSelect={() => setMenuAction('delete')}>
              <Trash2 className="size-5 text-danger" /> حذف فاتورة
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Price level + all-products button */}
      <div className="flex items-center justify-between gap-2 px-3 pt-3 pb-2">
        <div className="price-tabs" role="radiogroup" aria-label="نوع السعر">
          {([1, 2, 3] as const).map((l) => (
            <div className="tab-group" key={l}>
              <input type="radio" id={`price-level-${l}`} name="price-level" value={l} checked={level === l} onChange={() => changeLevel(l)} />
              <label htmlFor={`price-level-${l}`} aria-label={`السعر ${l}`}>
                <span className="num">{l}</span>
              </label>
            </div>
          ))}
        </div>
        <Button variant="outline" className="h-11 shrink-0 gap-2 rounded-xl px-4 text-base font-bold" onClick={() => setPickerOpen(true)}>
          <Boxes className="size-5" /> المنتجات
        </Button>
      </div>

      {/* Product search + camera */}
      <div className="flex items-center gap-2 px-3 pt-2 pb-3">
        <ProductSearch products={products} level={level} onPick={addProduct} />
        <Button variant="outline" size="icon-lg" className="size-12 shrink-0 rounded-xl" onClick={() => setScanOpen(true)} aria-label="قراءة الكودبار">
          <Camera className="size-6" />
        </Button>
      </div>

      {/* Cart */}
      <div className="flex-1 border-t pb-44">
        {items.length === 0 ? (
          <EmptyState icon={<PackageSearch />} title="لا توجد منتجات بعد" hint="ابحث عن منتج أو امسح الكودبار لإضافته" />
        ) : (
          <ul className="divide-y">
            <li className="grid grid-cols-[1fr_5.5rem_4.5rem_5rem_2.5rem] items-center gap-1 bg-muted/60 px-3 py-2 text-xs font-semibold text-muted-foreground">
              <span>المنتج</span>
              <span className="text-center">الكمية</span>
              <span className="text-center">السعر</span>
              <span className="text-center">المجموع</span>
              <span className="sr-only">حذف</span>
            </li>
            {items.map((it) => (
              <li key={it.productId} className="grid grid-cols-[1fr_5.5rem_4.5rem_5rem_2.5rem] items-center gap-1 px-3 py-2">
                <button type="button" className="text-start text-sm leading-tight font-semibold underline decoration-dotted underline-offset-4" onClick={() => setInfoId(it.productId)}>{it.name}</button>
                <div className="flex items-center justify-center gap-0.5">
                  <button
                    className="flex size-7 items-center justify-center rounded-lg bg-muted"
                    aria-label="إنقاص"
                    onClick={() => setItems((l) => l.map((x) => (x.productId === it.productId ? { ...x, quantity: Math.max(1, x.quantity - 1) } : x)))}
                  >
                    <Minus className="size-3.5" />
                  </button>
                  <input
                    aria-label="الكمية"
                    inputMode="decimal"
                    value={it.quantity}
                    onChange={(e) => {
                      const q = Number(e.target.value.replace(',', '.'))
                      if (!Number.isNaN(q)) setItems((l) => l.map((x) => (x.productId === it.productId ? { ...x, quantity: q } : x)))
                    }}
                    className="num w-8 bg-transparent text-center font-bold outline-none"
                  />
                  <button
                    className="flex size-7 items-center justify-center rounded-lg bg-muted"
                    aria-label="زيادة"
                    onClick={() => setItems((l) => l.map((x) => (x.productId === it.productId ? { ...x, quantity: x.quantity + 1 } : x)))}
                  >
                    <Plus className="size-3.5" />
                  </button>
                </div>
                <input
                  aria-label="السعر"
                  inputMode="decimal"
                  value={it.price}
                  onChange={(e) => {
                    const v = Number(e.target.value.replace(',', '.'))
                    if (!Number.isNaN(v)) setItems((l) => l.map((x) => (x.productId === it.productId ? { ...x, price: v } : x)))
                  }}
                  className="num w-full rounded-md bg-muted/60 py-1 text-center text-sm outline-none focus:ring-2 focus:ring-ring"
                />
                <span className="num text-center text-sm font-bold">{formatNumber(it.quantity * it.price)}</span>
                <button
                  className="flex size-9 items-center justify-center rounded-lg text-danger hover:bg-danger-soft"
                  aria-label={`حذف ${it.name}`}
                  onClick={() => setItems((l) => l.filter((x) => x.productId !== it.productId))}
                >
                  <Trash2 className="size-4.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Fixed bottom totals */}
      <div className="fixed inset-x-0 bottom-0 z-30 mx-auto w-full max-w-md border-t bg-background/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:border-x">
        <div className="flex items-stretch gap-2">
          <div className="flex-1 rounded-2xl bg-muted px-3 py-2">
            <p className="text-xs text-muted-foreground">المجموع · {items.length} منتج</p>
            <p className="num text-2xl font-extrabold">{formatMoney(total)}</p>
          </div>
          {customer && (
            <div className="flex-1 rounded-2xl bg-muted px-3 py-2">
              <p className="text-xs text-muted-foreground">الحساب القديم</p>
              <p className={cn('num text-lg font-bold', oldBalance > 0 ? 'text-danger' : 'text-success')}>{formatMoney(oldBalance)}</p>
            </div>
          )}
          <Button
            className="h-auto w-20 shrink-0 rounded-2xl bg-success text-white hover:bg-success/90"
            disabled={items.length === 0}
            onClick={() => setConfirmOpen(true)}
            aria-label="تأكيد البيع"
          >
            <Check className="size-9" strokeWidth={3} />
          </Button>
        </div>
      </div>

      <ProductPriceDialog
        product={products.find((p) => p.id === infoId) ?? null}
        line={items.find((i) => i.productId === infoId) ?? null}
        onClose={() => setInfoId(null)}
        onApply={(price) => setItems((l) => l.map((x) => (x.productId === infoId ? { ...x, price } : x)))}
      />

      <BarcodeScanner open={scanOpen} onOpenChange={setScanOpen} onDetected={onScanned} />

      <ProductPicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        products={products}
        level={level}
        items={items}
        onAdd={addProduct}
        onRemove={(p) =>
          setItems((list) =>
            list.flatMap((it) => (it.productId !== p.id ? [it] : it.quantity <= 1 ? [] : [{ ...it, quantity: it.quantity - 1 }])),
          )
        }
      />

      <ConfirmSaleDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        items={items}
        level={level}
        customer={customer}
        setCustomer={setCustomer}
        oldBalance={oldBalance}
        editing={editing}
        onFinished={() => {
          resetSale()
          setConfirmOpen(false)
        }}
      />

      {/* Pick an invoice for reprint / edit / delete */}
      <Sheet open={menuAction !== null} onOpenChange={(o) => !o && setMenuAction(null)}>
        <SheetContent side="bottom" className="mx-auto max-h-[75dvh] max-w-md rounded-t-3xl">
          <SheetHeader>
            <SheetTitle className="text-xl">
              {menuAction === 'reprint' ? 'إعادة طباعة فاتورة' : menuAction === 'edit' ? 'تعديل فاتورة' : 'حذف فاتورة'}
            </SheetTitle>
            <SheetDescription>اختر الفاتورة</SheetDescription>
          </SheetHeader>
          <ul className="divide-y overflow-y-auto px-4 pb-6">
            {recentSales.map((inv) => {
              const c = customers.find((x) => x.id === inv.customerId)
              const paid = invoiceRemaining(inv) <= 0
              return (
                <li key={inv.id}>
                  <button className="flex w-full items-center gap-3 py-3 text-start" onClick={() => pickInvoice(inv)}>
                    <span className="num w-14 font-bold">#{inv.number}</span>
                    <span className="flex-1">
                      <span className="block font-semibold">{c?.name ?? 'زبون عابر'}</span>
                      <span className="block text-xs text-muted-foreground">{formatDateTime(inv.date)}</span>
                    </span>
                    <span className="text-end">
                      <span className="num block font-bold">{formatMoney(invoiceTotal(inv))}</span>
                      <Pill tone={paid ? 'success' : 'danger'} className="text-xs">{paid ? 'خالص' : 'غير خالص'}</Pill>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </SheetContent>
      </Sheet>

      <Dialog open={toDelete !== null} onOpenChange={(o) => !o && setToDelete(null)}>
        <DialogContent className="max-w-sm" showCloseButton={false}>
          <DialogHeader>
            <DialogTitle className="text-xl">حذف الفاتورة رقم {toDelete?.number}؟</DialogTitle>
            <DialogDescription>ستُعاد الكميات إلى المخزون ويُحذف المبلغ من حساب العميل. لا يمكن التراجع.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-2">
            <Button
              className="h-12 bg-danger text-base text-white hover:bg-danger/90"
              onClick={() => {
                if (toDelete) store.deleteInvoice(toDelete.id)
                if (toDelete?.id === editingInvoiceId) resetSale()
                toast.success('تم حذف الفاتورة')
                setToDelete(null)
              }}
            >
              حذف
            </Button>
            <Button variant="outline" className="h-12 text-base" onClick={() => setToDelete(null)}>
              إلغاء
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Screen>
  )
}

/** Card over the sale screen: the product's three prices, buy price and stock; pick the price (and a per-unit discount) for this line only. */
function ProductPriceDialog({ product, line, onClose, onApply }: { product: Product | null; line: InvoiceItem | null; onClose: () => void; onApply: (price: number) => void }) {
  const [tier, setTier] = React.useState<0 | 1 | 2>(0)
  const [disc, setDisc] = React.useState('')
  React.useEffect(() => {
    if (!product || !line) return
    const idx = product.prices.findIndex((p) => p === line.price)
    setTier((idx >= 0 ? idx : 0) as 0 | 1 | 2)
    setDisc(idx >= 0 ? '' : String(Math.max(0, product.prices[0] - line.price) || ''))
  }, [product?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!product || !line) return <Dialog open={false} onOpenChange={onClose}><DialogContent className="hidden" /></Dialog>
  const d = Math.max(0, Number(disc.replace(',', '.')) || 0)
  const final = Math.max(0, product.prices[tier] - d)
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-xl">{product.name}</DialogTitle>
          <DialogDescription>اختر سعر هذا المنتج في الفاتورة وحدّد الخصم</DialogDescription>
        </DialogHeader>
        <dl className="grid grid-cols-2 gap-y-2 rounded-xl bg-muted p-3 text-sm">
          <dt className="text-muted-foreground">سعر الشراء</dt>
          <dd className="num text-end font-bold">{formatMoney(product.buyPrice)}</dd>
          <dt className="text-muted-foreground">الكمية في المخزون</dt>
          <dd className="num text-end font-bold">{product.quantity}</dd>
        </dl>
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="السعر">
          {([0, 1, 2] as const).map((i) => (
            <button key={i} type="button" role="radio" aria-checked={tier === i} onClick={() => setTier(i)} className={cn('flex flex-col items-center rounded-xl border-2 py-2', tier === i ? 'border-foreground bg-accent' : 'text-muted-foreground')}>
              <span className="text-xs">السعر {i + 1}</span>
              <span className="num text-base font-extrabold">{formatMoney(product.prices[i])}</span>
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="line-disc" className="text-sm font-semibold">خصم على الوحدة</label>
          <Input id="line-disc" inputMode="decimal" value={disc} onChange={(e) => setDisc(e.target.value)} placeholder="0" className="num h-11 w-32 text-center" />
        </div>
        <Button className="h-12 text-base font-bold" onClick={() => { onApply(final); onClose() }}>
          تطبيق · السعر <span className="num">{formatMoney(final)}</span>
        </Button>
      </DialogContent>
    </Dialog>
  )
}

function CustomerSearch({
  customers,
  value,
  onChange,
  balanceOf,
}: {
  customers: Customer[]
  value: Customer | null
  onChange: (c: Customer | null) => void
  balanceOf: (id: string) => number
}) {
  const [q, setQ] = React.useState('')
  const [open, setOpen] = React.useState(false)
  const results = q.trim()
    ? customers.filter((c) => c.name.includes(q.trim()) || c.phone.replace(/\s/g, '').includes(q.replace(/\s/g, '')))
    : customers

  if (value) {
    return (
      <div className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-xl border-2 border-foreground/70 bg-card px-2">
        <UserRound className="size-5 shrink-0" />
        <span className="flex-1 truncate font-bold">{value.name}</span>
        <button aria-label="إزالة العميل" className="rounded-md p-1 hover:bg-accent" onClick={() => onChange(null)}>
          <X className="size-4" />
        </button>
      </div>
    )
  }

  return (
    <div className="relative min-w-0 flex-1">
      <UserRound className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={q}
        onChange={(e) => {
          setQ(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder="بحث عن عميل"
        className="h-11 rounded-xl ps-10 text-base"
        aria-label="بحث عن عميل"
      />
      {open && (
        <ul className="absolute inset-x-0 top-12 z-40 max-h-72 overflow-y-auto rounded-xl border bg-popover p-1 shadow-lg">
          {results.length === 0 && <li className="px-3 py-3 text-sm text-muted-foreground">لا يوجد عميل بهذا الاسم</li>}
          {results.map((c) => {
            const b = balanceOf(c.id)
            return (
              <li key={c.id}>
                <button
                  className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-start hover:bg-accent"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onChange(c)
                    setQ('')
                    setOpen(false)
                  }}
                >
                  <span>
                    <span className="block font-semibold">{c.name}</span>
                    <span className="block text-xs text-muted-foreground" dir="ltr">{c.phone}</span>
                  </span>
                  <span className={cn('num text-sm font-bold', b > 0 ? 'text-danger' : 'text-success')}>{formatMoney(b)}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

/**
 * Full-screen list of every product, grouped by category. Tapping a product adds it to the invoice and the
 * screen stays open so several products can be picked in a row; it closes only with the X button.
 */
function ProductPicker({
  open,
  onOpenChange,
  products,
  level,
  items,
  onAdd,
  onRemove,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  products: Product[]
  level: PriceLevel
  items: InvoiceItem[]
  onAdd: (p: Product) => void
  onRemove: (p: Product) => void
}) {
  const [q, setQ] = React.useState('')
  const [cat, setCat] = React.useState<string>('all')
  const NONE = '__none'
  const categories = [...new Set(products.map((p) => p.category?.trim()).filter((c): c is string => !!c))]
  const hasUncategorised = products.some((p) => !p.category?.trim())
  const term = q.trim()
  const list = products
    .filter((p) => cat === 'all' || (cat === NONE ? !p.category?.trim() : p.category?.trim() === cat))
    .filter((p) => !term || p.name.includes(term) || p.barcode.includes(term))
  const inCart = (p: Product) => items.find((it) => it.productId === p.id)?.quantity ?? 0
  const picked = items.length

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        // Closes only with the X button: not by tapping outside or pressing Escape.
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
        className="top-0 left-0 flex h-dvh max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-0 p-0 pt-[var(--app-top)] sm:max-w-none"
      >
        <div className="mx-auto flex h-full w-full max-w-md flex-col">
          <div className="flex items-center gap-2 border-b px-3 py-3">
            <DialogHeader className="flex-1 text-start">
              <DialogTitle className="text-xl">المنتجات</DialogTitle>
              <DialogDescription>{picked > 0 ? `في الفاتورة ${picked} منتج` : 'اضغط على منتج لإضافته'}</DialogDescription>
            </DialogHeader>
            <DialogClose asChild>
              <Button variant="outline" size="icon-lg" className="rounded-xl" aria-label="إغلاق">
                <X className="size-6" />
              </Button>
            </DialogClose>
          </div>

          <div className="flex flex-col gap-2 border-b px-3 py-3">
            <div className="relative">
              <Search className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="بحث بالاسم أو الكودبار" className="h-11 rounded-xl ps-10 text-base" aria-label="بحث في المنتجات" />
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="التصنيفات">
              {[{ id: 'all', label: 'الكل' }, ...categories.map((c) => ({ id: c, label: c })), ...(hasUncategorised && categories.length > 0 ? [{ id: NONE, label: 'بدون تصنيف' }] : [])].map((c) => (
                <button
                  key={c.id}
                  role="tab"
                  aria-selected={cat === c.id}
                  onClick={() => setCat(c.id)}
                  className={cn('h-10 shrink-0 rounded-full border-2 px-4 text-sm font-bold', cat === c.id ? 'border-foreground bg-primary text-primary-foreground' : 'text-muted-foreground')}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <ul className="flex-1 divide-y overflow-y-auto">
            {list.length === 0 && <li className="p-6 text-center text-muted-foreground">لا توجد منتجات</li>}
            {list.map((p) => {
              const n = inCart(p)
              return (
                <li key={p.id} className="flex items-center gap-3 px-3 py-2.5">
                  <button className="flex min-w-0 flex-1 items-center gap-3 text-start" onClick={() => onAdd(p)}>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold">{p.name}</span>
                      <span className={cn('block text-xs', p.quantity <= 0 ? 'text-danger' : p.quantity <= 5 ? 'text-warning' : 'text-muted-foreground')}>
                        المتوفر: <span className="num">{p.quantity}</span> {p.unit}
                      </span>
                    </span>
                    <span className="num font-extrabold">{formatMoney(p.prices[level - 1])}</span>
                  </button>
                  {n > 0 ? (
                    <div className="flex items-center gap-1 rounded-xl bg-muted p-1">
                      <button className="flex size-9 items-center justify-center rounded-lg bg-background" aria-label={`إنقاص ${p.name}`} onClick={() => onRemove(p)}>
                        <Minus className="size-4" />
                      </button>
                      <span className="num w-7 text-center font-bold">{n}</span>
                      <button className="flex size-9 items-center justify-center rounded-lg bg-background" aria-label={`زيادة ${p.name}`} onClick={() => onAdd(p)}>
                        <Plus className="size-4" />
                      </button>
                    </div>
                  ) : (
                    <button className="flex size-11 items-center justify-center rounded-xl border" aria-label={`إضافة ${p.name}`} onClick={() => onAdd(p)}>
                      <Plus className="size-5" />
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function ProductSearch({ products, level, onPick }: { products: Product[]; level: PriceLevel; onPick: (p: Product) => void }) {
  const [q, setQ] = React.useState('')
  const term = q.trim()
  const results = term ? products.filter((p) => p.name.includes(term) || p.barcode.includes(term)).slice(0, 8) : []

  return (
    <div className="relative flex-1">
      <Search className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && results[0]) {
            onPick(results[0])
            setQ('')
          }
        }}
        placeholder="بحث عن منتج أو كودبار"
        className="h-12 rounded-xl ps-10 text-base"
        aria-label="بحث عن منتج"
      />
      {results.length > 0 && (
        <ul className="absolute inset-x-0 top-13 z-40 max-h-80 overflow-y-auto rounded-xl border bg-popover p-1 shadow-lg">
          {results.map((p) => (
            <li key={p.id}>
              <button
                className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-start hover:bg-accent"
                onClick={() => {
                  onPick(p)
                  setQ('')
                }}
              >
                <span>
                  <span className="block font-semibold">{p.name}</span>
                  <span className={cn('block text-xs', p.quantity <= 0 ? 'text-danger' : p.quantity <= 5 ? 'text-warning' : 'text-muted-foreground')}>
                    المتوفر: {p.quantity} {p.unit}
                  </span>
                </span>
                <span className="num font-bold">{formatMoney(p.prices[level - 1])}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function ConfirmSaleDialog({
  open,
  onOpenChange,
  items,
  level,
  customer,
  setCustomer,
  oldBalance,
  editing,
  onFinished,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  items: InvoiceItem[]
  level: PriceLevel
  customer: Customer | null
  setCustomer: (c: Customer | null) => void
  oldBalance: number
  editing?: Invoice
  onFinished: () => void
}) {
  const { saveInvoice, customers, settings, customerBalance } = useStore()
  const [paidInFull, setPaidInFull] = React.useState(true)
  const [discount, setDiscount] = React.useState('')
  const [paid, setPaid] = React.useState('')
  const [nameQuery, setNameQuery] = React.useState('')
  const [addOpen, setAddOpen] = React.useState(false)
  const [saved, setSaved] = React.useState<Invoice | null>(null)

  React.useEffect(() => {
    if (!open) return
    setSaved(null)
    setNameQuery('')
    if (editing) {
      setDiscount(editing.discount ? String(editing.discount) : '')
      const remaining = invoiceRemaining({ ...editing, items })
      setPaidInFull(remaining <= 0)
      setPaid(String(editing.paid))
    } else {
      setPaidInFull(true)
      setDiscount('')
      setPaid('')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const subtotal = items.reduce((s, it) => s + it.quantity * it.price, 0)
  const disc = Math.min(subtotal, Number(discount) || 0)
  const net = subtotal - disc
  const paidAmount = paidInFull ? net : Math.min(net, Number(paid) || 0)
  const remaining = net - paidAmount
  const newBalance = oldBalance + remaining

  const matches = nameQuery.trim() ? customers.filter((c) => c.name.includes(nameQuery.trim())).slice(0, 4) : []

  let problem: { tone: 'danger' | 'warning'; text: string } | null = null
  if (remaining > 0 && !customer) problem = { tone: 'danger', text: 'البيع بالدين يتطلب اختيار عميل' }
  else if (remaining > 0 && customer && !customer.canBorrow) problem = { tone: 'danger', text: `${customer.name} ممنوع من الاستدانة` }
  else if (remaining > 0 && customer?.creditLimit && newBalance > customer.creditLimit)
    problem = { tone: 'danger', text: `يتجاوز الحد الأقصى للدين (${formatMoney(customer.creditLimit)})` }
  else if (remaining > 0 && !paidInFull && paidAmount === 0) problem = { tone: 'warning', text: 'لم يُدفع أي مبلغ — سيُسجَّل كاملاً ديناً' }

  const blocked = problem?.tone === 'danger'

  const confirm = (print: boolean) => {
    const inv = saveInvoice({
      id: editing?.id,
      type: 'sale',
      customerId: customer?.id,
      items,
      discount: disc,
      paid: paidAmount,
      priceLevel: level,
    })
    toast.success(editing ? `تم تعديل الفاتورة رقم ${inv.number}` : `تم البيع · فاتورة رقم ${inv.number}`)
    if (print || settings.printer.autoPrint)
      void reportPrint(printInvoice(inv, customer ?? undefined, settings.printer, customer ? { old: oldBalance, next: newBalance } : undefined))
    setSaved(inv)
  }

  return (
    <Dialog open={open} onOpenChange={(o) => (saved && !o ? onFinished() : onOpenChange(o))}>
      <DialogContent className="max-h-[92dvh] max-w-md gap-4 overflow-y-auto p-5" showCloseButton={false}>
        {saved ? (
          <div className="flex flex-col items-center gap-4 py-4 text-center">
            <div className="flex size-20 items-center justify-center rounded-full bg-success-soft text-success">
              <Check className="size-10" strokeWidth={3} />
            </div>
            <DialogHeader className="items-center">
              <DialogTitle className="text-2xl">تم تأكيد البيع</DialogTitle>
              <DialogDescription className="text-base">
                فاتورة رقم <span className="num font-bold">{saved.number}</span> · {formatMoney(invoiceTotal(saved))}
              </DialogDescription>
            </DialogHeader>
            <Button
              className="h-14 w-full bg-success text-lg font-bold text-white hover:bg-success/90"
              onClick={() => {
                const c = customer ? customers.find((x) => x.id === customer.id) : undefined
                shareOnWhatsApp(invoiceMessage(saved, settings.printer.shopName, c, c ? customerBalance(c.id) : undefined), c?.phone)
                onFinished()
              }}
            >
              <Share2 className="size-5" /> مشاركة على واتساب
            </Button>
            <Button variant="outline" className="h-12 w-full text-base" onClick={onFinished}>
              إلغاء
            </Button>
          </div>
        ) : (
          <>
            <DialogHeader className="sr-only">
              <DialogTitle>تأكيد البيع</DialogTitle>
              <DialogDescription>حدد حالة الدفع وأكد الفاتورة</DialogDescription>
            </DialogHeader>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setPaidInFull(true)}
                className={cn(
                  'h-16 rounded-2xl border-2 text-2xl font-extrabold transition-colors',
                  paidInFull ? 'border-success bg-success text-white' : 'border-border text-muted-foreground',
                )}
              >
                خالص
              </button>
              <button
                onClick={() => setPaidInFull(false)}
                className={cn(
                  'h-16 rounded-2xl border-2 text-2xl font-extrabold transition-colors',
                  !paidInFull ? 'border-danger bg-danger text-white' : 'border-border text-muted-foreground',
                )}
              >
                غير خالص
              </button>
            </div>

            <div className="text-center">
              <p className="text-sm text-muted-foreground">المبلغ</p>
              <p className="num text-4xl font-extrabold">{formatMoney(net)}</p>
            </div>

            <dl className="divide-y rounded-2xl border text-base">
              <Row label="إجمالي الفاتورة" value={formatMoney(subtotal)} />
              <div className="flex items-center justify-between gap-3 px-4 py-2">
                <dt className="text-muted-foreground">الخصم</dt>
                <Input inputMode="decimal" value={discount} onChange={(e) => setDiscount(e.target.value)} placeholder="0" className="num h-10 w-32 text-center text-base" aria-label="الخصم" />
              </div>
              <div className="flex items-center justify-between gap-3 px-4 py-2">
                <dt className="text-muted-foreground">المبلغ المدفوع</dt>
                {paidInFull ? (
                  <dd className="num font-bold text-success">{formatMoney(paidAmount)}</dd>
                ) : (
                  <Input inputMode="decimal" value={paid} onChange={(e) => setPaid(e.target.value)} placeholder="0" className="num h-10 w-32 text-center text-base" aria-label="المبلغ المدفوع" />
                )}
              </div>
              <Row label="الحساب القديم" value={formatMoney(oldBalance)} tone={oldBalance > 0 ? 'danger' : undefined} />
              <Row label="الحساب الجديد" value={formatMoney(newBalance)} tone={newBalance > 0 ? 'danger' : 'success'} bold />
            </dl>

            {/* Customer */}
            {customer ? (
              <div className="flex items-center gap-2 rounded-2xl bg-muted px-4 py-3">
                <UserRound className="size-5" />
                <span className="flex-1 font-bold">{customer.name}</span>
                <Button size="sm" variant="ghost" onClick={() => setCustomer(null)}>تغيير</Button>
              </div>
            ) : (
              <div className="relative">
                <div className="flex gap-2">
                  <Input value={nameQuery} onChange={(e) => setNameQuery(e.target.value)} placeholder="اسم الزبون" className="h-12 text-base" aria-label="اسم الزبون" />
                  <Button className="size-12 shrink-0 rounded-xl bg-info text-white hover:bg-info/90" aria-label="إضافة عميل جديد" onClick={() => setAddOpen(true)}>
                    <Plus className="size-6" strokeWidth={3} />
                  </Button>
                </div>
                {matches.length > 0 && (
                  <ul className="mt-1 rounded-xl border p-1">
                    {matches.map((c) => (
                      <li key={c.id}>
                        <button className="w-full rounded-lg px-3 py-2 text-start font-semibold hover:bg-accent" onClick={() => setCustomer(c)}>
                          {c.name}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {nameQuery.trim() && matches.length === 0 && (
                  <p className="mt-1 text-sm text-warning">العميل غير موجود — اضغط + لإضافته</p>
                )}
              </div>
            )}

            {problem && (
              <p className={cn('rounded-xl px-4 py-2.5 text-sm font-semibold', problem.tone === 'danger' ? 'bg-danger-soft text-danger' : 'bg-warning-soft text-warning')}>
                {problem.text}
              </p>
            )}

            <div className="grid gap-2">
              <Button disabled={blocked} className="h-14 text-lg font-bold" onClick={() => confirm(true)}>
                <Printer className="size-5" /> تأكيد وطباعة
              </Button>
              <Button disabled={blocked} className="h-14 bg-success text-lg font-bold text-white hover:bg-success/90" onClick={() => confirm(false)}>
                <Check className="size-5" strokeWidth={3} /> تأكيد البيع
              </Button>
              <Button variant="outline" className="h-12 text-base" onClick={() => onOpenChange(false)}>
                إلغاء والعودة للفاتورة
              </Button>
            </div>

            <QuickCustomerDialog open={addOpen} onOpenChange={setAddOpen} initialName={nameQuery} onCreated={(c) => setCustomer(c)} />
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

function Row({ label, value, tone, bold }: { label: string; value: string; tone?: 'danger' | 'success'; bold?: boolean }) {
  return (
    <div className="flex items-center justify-between px-4 py-2.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn('num', bold && 'text-lg font-extrabold', tone === 'danger' && 'text-danger', tone === 'success' && 'text-success')}>{value}</dd>
    </div>
  )
}
