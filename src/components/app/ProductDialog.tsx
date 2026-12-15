import * as React from 'react'
import { Barcode, Camera, Printer, Save } from 'lucide-react'
import { toast } from 'sonner'

import { BarcodeScanner } from '@/components/app/BarcodeScanner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { generateBarcode } from '@/lib/format'
import { useStore } from '@/lib/store'
import type { Product } from '@/lib/types'

/** Add / edit a product. Used by the products page and by the purchase and order invoices. */
export function ProductDialog({ value, onClose, onPrintLabel, onSaved }: { value: Product | 'new' | null; onClose: () => void; onPrintLabel?: (id: string) => void; onSaved?: (p: Product) => void }) {
  const { saveProduct, products, categories } = useStore()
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
            const saved = saveProduct({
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
            onSaved?.(saved)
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
                {[...new Set([...categories, ...products.map((p) => p.category?.trim()).filter((c): c is string => !!c)])].map((c) => (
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
          {!isNew && value && onPrintLabel && (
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
