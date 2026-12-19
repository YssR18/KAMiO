import * as React from 'react'
import { Minus, Plus, Printer, Search } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { formatMoney } from '@/lib/format'
import { printLabelItems } from '@/lib/printer'
import { labelReceipt } from '@/lib/receipt'
import { reportPrint } from '@/lib/share'
import { useStore } from '@/lib/store'
import { cn } from '@/lib/utils'

const MAX_COPIES = 99

/** Pick products, set how many labels each, and print barcode labels on the thermal printer. */
export function LabelPrintDialog({
  open,
  onOpenChange,
  initialIds,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  initialIds?: string[]
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] max-w-md overflow-y-auto">
        {/* mounted only while open, so every opening starts with fresh selections */}
        <LabelBody
          initialIds={initialIds}
          onClose={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  )
}

function LabelBody({
  initialIds,
  onClose,
}: {
  initialIds?: string[]
  onClose: () => void
}) {
  const { products, settings, updateSettings } = useStore()
  const p = settings.printer
  const [q, setQ] = React.useState('')
  const [copies, setCopies] = React.useState<Record<string, number>>(() =>
    Object.fromEntries((initialIds ?? []).map((id) => [id, 1])),
  )
  const [level, setLevel] = React.useState<0 | 1 | 2>(0)
  const [busy, setBusy] = React.useState(false)

  const list = products.filter(
    (x) =>
      !q.trim() || x.name.includes(q.trim()) || x.barcode.includes(q.trim()),
  )
  const total = Object.values(copies).reduce((s, n) => s + n, 0)
  const setCount = (id: string, n: number) =>
    setCopies((c) => {
      const next = { ...c }
      if (n <= 0) delete next[id]
      else next[id] = Math.min(MAX_COPIES, n)
      return next
    })
  const setPrinter = (patch: Partial<typeof p>) =>
    updateSettings({ printer: { ...p, ...patch } })

  const print = async () => {
    const chosen = products.filter((x) => (copies[x.id] ?? 0) > 0)
    if (!chosen.length) return
    setBusy(true)
    const ok = await reportPrint(
      printLabelItems(
        chosen.map((x) => ({
          name: x.name,
          code: x.barcode,
          price: formatMoney(x.prices[level], p.showCurrency !== false),
          copies: copies[x.id],
        })),
        p,
        // no label printer chosen: the labels are printed on the receipt printer, one per copy
        () => chosen.flatMap((x) => Array.from({ length: copies[x.id] }, () => labelReceipt(x, p, level))),
      ),
    )
    setBusy(false)
    if (ok && (p.labelAddress || p.address)) onClose()
    else if (ok) toast.message('اختر الطابعة من نافذة الطباعة')
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-xl">طباعة ملصقات الكود بار</DialogTitle>
        <DialogDescription>
          اختر المنتجات وعدد الملصقات لكل منتج
        </DialogDescription>
      </DialogHeader>

      <div className="relative">
        <Search className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="بحث بالاسم أو الكودبار"
          className="h-12 ps-10 text-base"
          aria-label="بحث عن منتج"
        />
      </div>

      <ul className="max-h-64 divide-y overflow-y-auto rounded-2xl border">
        {list.length === 0 && (
          <li className="p-4 text-center text-sm text-muted-foreground">
            لا توجد منتجات
          </li>
        )}
        {list.map((x) => {
          const n = copies[x.id] ?? 0
          return (
            <li
              key={x.id}
              className={cn(
                'flex items-center gap-2 p-2.5',
                n > 0 && 'bg-accent/60',
              )}
            >
              <button
                className="min-w-0 flex-1 text-start"
                onClick={() => setCount(x.id, n > 0 ? 0 : 1)}
              >
                <span className="block truncate font-bold">{x.name}</span>
                <span
                  className="num block text-xs text-muted-foreground"
                  dir="ltr"
                >
                  {x.barcode} · {formatMoney(x.prices[level])}
                </span>
              </button>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="size-9 rounded-lg"
                  onClick={() => setCount(x.id, n - 1)}
                  aria-label="أنقص"
                  disabled={n === 0}
                >
                  <Minus className="size-4" />
                </Button>
                <span className="num w-8 text-center font-bold">{n}</span>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="size-9 rounded-lg"
                  onClick={() => setCount(x.id, n + 1)}
                  aria-label="زِد"
                >
                  <Plus className="size-4" />
                </Button>
              </div>
            </li>
          )
        })}
      </ul>

      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            setCopies(Object.fromEntries(list.map((x) => [x.id, 1])))
          }
        >
          تحديد الكل
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            setCopies(
              Object.fromEntries(
                list
                  .filter((x) => x.quantity > 0)
                  .map((x) => [
                    x.id,
                    Math.min(MAX_COPIES, Math.round(x.quantity)),
                  ]),
              ),
            )
          }
        >
          حسب كمية المخزون
        </Button>
      </div>

      <div className="flex flex-col gap-3 rounded-xl bg-muted p-3">
        <div className="flex flex-col gap-2">
          <Label>السعر المطبوع</Label>
          <div className="grid grid-cols-3 gap-2">
            {([0, 1, 2] as const).map((i) => (
              <button
                key={i}
                onClick={() => setLevel(i)}
                className={cn(
                  'h-10 rounded-lg border-2 text-sm font-bold',
                  level === i
                    ? 'border-foreground bg-primary text-primary-foreground'
                    : 'bg-background text-muted-foreground',
                )}
              >
                سعر {i + 1}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between">
          <Label htmlFor="lbl-name">اسم المنتج على الملصق</Label>
          <Switch
            id="lbl-name"
            checked={p.labelName !== false}
            onCheckedChange={(v) => setPrinter({ labelName: v })}
          />
        </div>
        <div className="flex items-center justify-between">
          <Label htmlFor="lbl-price">السعر على الملصق</Label>
          <Switch
            id="lbl-price"
            checked={p.labelPrice !== false}
            onCheckedChange={(v) => setPrinter({ labelPrice: v })}
          />
        </div>
      </div>

      <Button
        className="h-14 text-lg font-bold"
        disabled={total === 0 || busy}
        onClick={() => void print()}
      >
        <Printer className="size-5" /> طباعة{' '}
        <span className="num">{total}</span> ملصق
      </Button>
    </>
  )
}
