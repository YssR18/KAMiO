import * as React from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { Camera, FolderPlus, Menu, Package, Plus, Printer, Search } from 'lucide-react'
import { toast } from 'sonner'

import { BarcodeScanner } from '@/components/app/BarcodeScanner'
import { CategoryDialog } from '@/components/app/CategoryDialog'
import { LabelPrintDialog } from '@/components/app/LabelPrintDialog'
import { ProductDialog } from '@/components/app/ProductDialog'
import { EmptyState, Pill, Screen, ScreenHeader } from '@/components/app/Screen'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { formatNumber, isCurrencyVisible } from '@/lib/format'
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
  const [categoryOpen, setCategoryOpen] = React.useState(false)
  const currencyOn = isCurrencyVisible()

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
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon-lg" variant="outline" className="rounded-xl" aria-label="القائمة">
                <Menu className="size-6" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="min-w-52">
              <DropdownMenuItem className="h-11 text-base" onSelect={() => setEditing('new')}>
                <Plus className="size-5" /> إضافة منتج
              </DropdownMenuItem>
              <DropdownMenuItem className="h-11 text-base" onSelect={() => setCategoryOpen(true)}>
                <FolderPlus className="size-5" /> إضافة تصنيف
              </DropdownMenuItem>
              <DropdownMenuItem className="h-11 text-base" onSelect={() => setLabels([])}>
                <Printer className="size-5" /> طباعة ملصقات الكود بار
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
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
                      {/* the three sale prices on one line, small enough not to grow the card */}
                      <span className="num mt-0.5 flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-muted-foreground">
                        {p.prices.map((price, i) => (
                          <span key={i} className={cn('rounded-md bg-muted px-1.5 py-0.5', i === 0 && 'text-foreground')}>{formatNumber(price)}</span>
                        ))}
                        {currencyOn && <span className="text-[11px]">د.ج</span>}
                      </span>
                    </span>
                    <span className="flex flex-col items-end gap-1">
                      <Pill tone={st.tone} className="text-xs">
                        <span className="num">{p.quantity}</span> {st.label}
                      </Pill>
                      <span className="num block text-[11px] text-muted-foreground" dir="ltr">{p.barcode}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <ProductDialog value={editing} onClose={() => setEditing(null)} onPrintLabel={(id) => { setEditing(null); setLabels([id]) }} />
      <CategoryDialog open={categoryOpen} onOpenChange={setCategoryOpen} />
      <LabelPrintDialog open={labels !== null} onOpenChange={(o) => !o && setLabels(null)} initialIds={labels ?? []} />
      <BarcodeScanner open={scanOpen} onOpenChange={setScanOpen} onDetected={onScanned} />
    </Screen>
  )
}
