import * as React from 'react'
import { Calculator as CalcIcon, ClipboardPaste, Copy, Delete } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'

/** Evaluates + - × ÷ expressions without eval(). Returns null when the expression is incomplete. */
export function evaluate(expr: string): number | null {
  const tokens = expr.match(/\d+\.?\d*|\.\d+|[+\-×÷]/g)
  if (!tokens || tokens.join('') !== expr.replace(/\s/g, '')) return null
  let i = 0
  const num = (): number | null => {
    let sign = 1
    while (tokens[i] === '-') { sign = -sign; i++ }
    const t = tokens[i]
    if (t === undefined || /[+\-×÷]/.test(t)) return null
    i++
    return sign * parseFloat(t)
  }
  const term = (): number | null => {
    let v = num()
    while (v !== null && (tokens[i] === '×' || tokens[i] === '÷')) {
      const op = tokens[i++]
      const r = num()
      if (r === null) return null
      v = op === '×' ? v * r : v / r
    }
    return v
  }
  let v = term()
  while (v !== null && (tokens[i] === '+' || tokens[i] === '-')) {
    const op = tokens[i++]
    const r = term()
    if (r === null) return null
    v = op === '+' ? v + r : v - r
  }
  return i === tokens.length && v !== null && Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : null
}

const KEYS = ['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '-', '.', '0', 'C', '+']

/** Calculator button + dialog. "Insert" puts the result into the field that was focused before opening; "Copy" copies the result. */
export function Calculator() {
  const [open, setOpen] = React.useState(false)
  const [expr, setExpr] = React.useState('')
  const target = React.useRef<HTMLInputElement | HTMLTextAreaElement | null>(null)

  // Remember the last text field the person used, so the result can be inserted into it.
  React.useEffect(() => {
    const onFocus = (e: FocusEvent) => {
      const el = e.target
      if ((el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) && !el.closest('[data-calculator]') && el.type !== 'file') target.current = el
    }
    document.addEventListener('focusin', onFocus)
    return () => document.removeEventListener('focusin', onFocus)
  }, [])

  const result = evaluate(expr)
  const shown = result !== null ? String(result) : ''

  const press = (k: string) => {
    if (k === 'C') return setExpr('')
    setExpr((e) => e + k)
  }

  const copy = async () => {
    const text = shown || expr
    if (!text) return
    try {
      await navigator.clipboard.writeText(`${expr} = ${shown}`.trim())
      toast.success('تم نسخ العملية')
    } catch {
      toast.error('تعذر النسخ')
    }
  }

  const insert = () => {
    const el = target.current
    if (result === null) return
    if (!el || !el.isConnected) return toast.warning('اضغط على خانة إدخال أولاً ثم افتح الآلة الحاسبة')
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')?.set
    setter?.call(el, shown)
    el.dispatchEvent(new Event('input', { bubbles: true }))
    setOpen(false)
    toast.success('تم إدراج الناتج')
  }

  return (
    <>
      <Button variant="outline" size="icon-lg" className="rounded-xl" onClick={() => setOpen(true)} aria-label="الآلة الحاسبة">
        <CalcIcon className="size-5" />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xs" data-calculator>
          <DialogHeader>
            <DialogTitle>الآلة الحاسبة</DialogTitle>
            <DialogDescription className="sr-only">حساب سريع مع إدراج الناتج أو نسخه</DialogDescription>
          </DialogHeader>
          <div dir="ltr" className="rounded-xl bg-muted p-3 text-end">
            <p className="num min-h-6 break-all text-sm text-muted-foreground">{expr || '0'}</p>
            <p className="num min-h-9 text-3xl font-extrabold">{shown || ' '}</p>
          </div>
          <div dir="ltr" className="grid grid-cols-4 gap-2">
            {KEYS.map((k) => (
              <Button key={k} variant={/[÷×\-+]/.test(k) ? 'secondary' : 'outline'} className="num h-12 text-xl font-bold" onClick={() => press(k)}>
                {k}
              </Button>
            ))}
            <Button variant="outline" className="col-span-4 h-10" onClick={() => setExpr((e) => e.slice(0, -1))} aria-label="مسح حرف">
              <Delete className="size-5" />
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button className="h-12 bg-success text-base font-bold text-white hover:bg-success/90" disabled={result === null} onClick={insert}>
              <ClipboardPaste className="size-5" /> إدراج
            </Button>
            <Button variant="outline" className="h-12 text-base font-bold" disabled={!expr} onClick={() => void copy()}>
              <Copy className="size-5" /> نسخ
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
