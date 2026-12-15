import * as React from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { Barcode, Camera, Package, Plus, Printer, Save, Search } from 'lucide-react'
import { toast } from 'sonner'

import { BarcodeScanner } from '@/components/app/BarcodeScanner'
import { LabelPrintDialog } from '@/components/app/LabelPrintDialog'
import { EmptyState, Pill, Screen, ScreenHeader } from '@/components/app/Screen'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { formatMoney, generateBarcode } from '@/lib/format'
import { useStore } from '@/lib/store'
import type { Product } from '@/lib/types'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/products')({
  component: ProductsScreen,
})

const stockTone = (q: number) =>
  q <= 0 ? { tone: 'danger' as const, label: 'نفد' } : q <= 5 ? { tone: 'warning' as const, label: 'منخفض' } : { tone: 'success' as const, label: 'متوفر' }

const sources = [
  { id: 'all', label: 'الكل' },
  { id: 'manual', label: 'مُدخلة يدوياً' },
  { id: 'purchase', label: 'من الموردين' },
] as const

function ProductsScreen() {
  const { products } = useStore()
  const [q, setQ] = React.useState('')
  const [source, setSource] = React.useState<(typeof sources)[number]['id']>('all')
  const [editing, setEditing] = React.useState<Product | 'new' | null>(null)
  const [scanOpen, setScanOpen] = React.useState(false)
  const [labels, setLabels] = React.useState<string[] | null>(null)

  const list = products
    .filter((p) => source === 'all' || p.source === source)
    .filter((p) => !q.trim() || p.name.includes(q.trim()) || p.barcode.includes(q.trim()))

  const onScanned = React.useCallback(
    (code: string) => {
      setScanOpen(false)
      const p = products.find((x) => x.barcode === code)
      if (p) setEditing(p)
      else {
        setQ(code)
        toast.warning('منتج غير مسجل بهذا الكودبار')
      }
    },
    [products],
  )

  return (
    <Screen>
      <ScreenHeader
        title="المنتجات"
        actions={
          <>
            <Button size="icon-lg" variant="outline" className="rounded-xl" onClick={() => setLabels([])} aria-label="طباعة ملصقات الكود بار">
              <Printer className="size-5" />
            </Button>
            <Button size="icon-lg" className="rounded-xl" onClick={() => setEditing('new')} aria-label="إضافة منتج">
              <Plus className="size-6" />
            </Button>
          </>
        }
      />
      <div className="flex flex-col gap-3 px-4 pt-3">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="بحث بالاسم أو الكودبار" className="h-12 ps-10 text-base" aria-label="بحث عن منتج" />
          </div>
          <Button variant="outline" className="size-12 rounded-xl" onClick={() => setScanOpen(true)} aria-label="قراءة الكودبار">
            <Camera className="size-6" />
          </Button>
        </div>
        <div className="flex gap-2" role="tablist" aria-label="مصدر المنتج">
          {sources.map((s) => (
            <button
              key={s.id}
              role="tab"
              aria-selected={source === s.id}
              onClick={() => setSource(s.id)}
              className={cn('h-10 rounded-full border-2 px-4 text-sm font-bold', source === s.id ? 'border-foreground bg-primary text-primary-foreground' : 'text-muted-foreground')}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 p-4">
        {list.length === 0 ? (
          <EmptyState icon={<Package />} title="لا توجد منتجات" hint="أضف منتجاً بالزر + أو عبر فاتورة مشتريات" />
        ) : (
          <ul className="divide-y rounded-2xl border bg-card">
            {list.map((p) => {
              const st = stockTone(p.quantity)
              return (
                <li key={p.id}>
                  <button onClick={() => setEditing(p)} className="flex w-full items-center gap-3 p-3 text-start hover:bg-accent/60">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-muted">
                      <Package className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold">{p.name}</span>
                      <span className="num block text-xs text-muted-foreground" dir="ltr">{p.barcode}</span>
                    </span>
                    <span className="flex flex-col items-end gap-1">
                      <span className="num font-extrabold">{formatMoney(p.prices[0])}</span>
                      <Pill tone={st.tone} className="text-xs">
                        <span className="num">{p.quantity}</span> {st.label}
                      </Pill>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <ProductDialog value={editing} onClose={() => setEditing(null)} onPrintLabel={(id) => { setEditing(null); setLabels([id]) }} />
      <LabelPrintDialog open={labels !== null} onOpenChange={(o) => !o && setLabels(null)} initialIds={labels ?? []} />
      <BarcodeScanner open={scanOpen} onOpenChange={setScanOpen} onDetected={onScanned} />
    </Screen>
  )
}

function ProductDialog({ value, onClose, onPrintLabel }: { value: Product | 'new' | null; onClose: () => void; onPrintLabel: (id: string) => void }) {
  const { saveProduct, products } = useStore()
  const isNew = value === 'new'
  const [form, setForm] = React.useState({ name: '', barcode: '', category: '', unit: 'قطعة', buyPrice: '', quantity: '', p1: '', p2: '', p3: '' })
  const [scanOpen, setScanOpen] = React.useState(false)

  React.useEffect(() => {
    if (!value) return
    if (value === 'new') setForm({ name: '', barcode: generateBarcode(products.map((p) => p.barcode)), category: '', unit: 'قطعة', buyPrice: '', quantity: '', p1: '', p2: '', p3: '' })
    else
      setForm({
        name: value.name,
        barcode: value.barcode,
        category: value.category ?? '',
        unit: value.unit,
        buyPrice: String(value.buyPrice),
        quantity: String(value.quantity),
        p1: String(value.prices[0]),
        p2: String(value.prices[1]),
        p3: String(value.prices[2]),
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the form is (re)filled only when the dialog's target changes
  }, [value])

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const n = (s: string) => Number(s.replace(',', '.')) || 0
  const lowMargin = n(form.p1) > 0 && n(form.buyPrice) > 0 && n(form.p3 || form.p1) <= n(form.buyPrice)
  const onScanned = React.useCallback((code: string) => {
    setForm((f) => ({ ...f, barcode: code }))
    setScanOpen(false)
  }, [])

  return (
    <Dialog open={value !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] max-w-md overflow-y-auto">
        <DialogHeader>
          <div className="mb-1 flex items-center justify-center gap-2 rounded-xl border-2 border-dashed py-3">
            <Barcode className="size-6" />
            <span className="num text-xl font-bold tracking-widest" dir="ltr">{form.barcode || '— — —'}</span>
          </div>
          <DialogTitle className="text-xl">{isNew ? 'منتج جديد' : form.name}</DialogTitle>
          <DialogDescription>{isNew ? 'أدخل معلومات المنتج وأسعاره الثلاثة' : 'عدّل المعلومات ثم احفظ'}</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (!form.name.trim()) return
            saveProduct({
              id: isNew || !value ? undefined : value.id,
              name: form.name.trim(),
              barcode: form.barcode.trim() || generateBarcode(products.map((p) => p.barcode)),
              category: form.category.trim() || undefined,
              unit: form.unit.trim() || 'قطعة',
              buyPrice: n(form.buyPrice),
              quantity: n(form.quantity),
              prices: [n(form.p1), n(form.p2) || n(form.p1), n(form.p3) || n(form.p2) || n(form.p1)],
              source: isNew || !value ? 'manual' : value.source,
            })
            toast.success(isNew ? 'تمت إضافة المنتج' : 'تم حفظ التعديلات')
            onClose()
          }}
        >
          <F label="اسم المنتج" id="pn">
            <Input id="pn" value={form.name} onChange={set('name')} className="h-12 text-base" />
          </F>
          <div className="grid grid-cols-[1fr_auto] items-end gap-2">
            <F label="رقم الكودبار" id="pb">
              <Input id="pb" dir="ltr" inputMode="numeric" value={form.barcode} onChange={set('barcode')} className="num h-12 text-base" />
            </F>
            <Button type="button" variant="outline" className="size-12 rounded-xl" onClick={() => setScanOpen(true)} aria-label="مسح الكودبار">
              <Camera className="size-5" />
            </Button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <F label="سعر الشراء" id="pbuy">
              <Input id="pbuy" inputMode="decimal" value={form.buyPrice} onChange={set('buyPrice')} className="num h-12 text-base" />
            </F>
            <F label="الكمية" id="pq">
              <Input id="pq" inputMode="decimal" value={form.quantity} onChange={set('quantity')} className="num h-12 text-base" />
            </F>
            <F label="التصنيف" id="pcat">
              <Input id="pcat" list="product-categories" value={form.category} onChange={set('category')} placeholder="مثال: مشروبات" className="h-12 text-base" />
              <datalist id="product-categories">
                {[...new Set(products.map((p) => p.category?.trim()).filter((c): c is string => !!c))].map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </F>
            <F label="الوحدة" id="pu">
              <Input id="pu" value={form.unit} onChange={set('unit')} className="h-12 text-base" />
            </F>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(['p1', 'p2', 'p3'] as const).map((k, i) => (
              <F key={k} label={`سعر البيع ${i + 1}`} id={k}>
                <Input id={k} inputMode="decimal" value={form[k]} onChange={set(k)} className="num h-12 text-base font-bold" />
              </F>
            ))}
          </div>
          {lowMargin && <p className="rounded-xl bg-warning-soft px-3 py-2 text-sm font-semibold text-warning">تنبيه: أحد أسعار البيع لا يتجاوز سعر الشراء</p>}
          <Button type="submit" disabled={!form.name.trim()} className="mt-1 h-14 text-lg font-bold">
            <Save className="size-5" /> حفظ
          </Button>
          {!isNew && value && (
            <Button type="button" variant="outline" className="h-12 text-base" onClick={() => onPrintLabel(value.id)}>
              <Printer className="size-5" /> طباعة ملصق الكود بار
            </Button>
          )}
        </form>
        <BarcodeScanner open={scanOpen} onOpenChange={setScanOpen} onDetected={onScanned} />
      </DialogContent>
    </Dialog>
  )
}

function F({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="text-sm text-muted-foreground">{label}</Label>
      {children}
    </div>
  )
}
