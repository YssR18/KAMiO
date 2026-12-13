import { useNavigate } from '@tanstack/react-router'
import { Pencil, Printer, Share2 } from 'lucide-react'

import { Pill } from '@/components/app/Screen'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  formatDateTime,
  formatMoney,
  invoiceRemaining,
  invoiceSubtotal,
  invoiceTotal,
  invoiceTypeLabel,
} from '@/lib/format'
import { invoiceMessage, printInvoice, reportPrint, shareOnWhatsApp } from '@/lib/share'
import { useStore } from '@/lib/store'
import type { Invoice } from '@/lib/types'

export function invoiceStatus(inv: Invoice) {
  if (inv.type === 'order') return { tone: 'warning' as const, label: 'طلب قيد التجهيز' }
  return invoiceRemaining(inv) <= 0
    ? { tone: 'success' as const, label: 'خالصة' }
    : { tone: 'danger' as const, label: 'غير خالصة' }
}

export function InvoiceDetailDialog({ invoice, onOpenChange }: { invoice: Invoice | null; onOpenChange: (open: boolean) => void }) {
  const { customers, settings, customerBalance, setEditingInvoice } = useStore()
  const navigate = useNavigate()
  const customer = invoice?.customerId ? customers.find((c) => c.id === invoice.customerId) : undefined

  return (
    <Dialog open={invoice !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-md overflow-y-auto">
        {invoice && (
          <>
            <DialogHeader>
              <DialogTitle className="text-xl">
                {invoiceTypeLabel[invoice.type]} <span className="num">#{invoice.number}</span>
              </DialogTitle>
              <DialogDescription>
                {formatDateTime(invoice.date)} · {customer?.name ?? invoice.partyName ?? 'زبون عابر'}
              </DialogDescription>
            </DialogHeader>
            <div>
              <Pill tone={invoiceStatus(invoice).tone}>{invoiceStatus(invoice).label}</Pill>
            </div>
            <ul className="divide-y rounded-xl border">
              {invoice.items.map((it) => (
                <li key={it.productId} className="grid grid-cols-[1fr_auto_auto] items-center gap-3 px-3 py-2.5">
                  <span className="truncate font-semibold">{it.name}</span>
                  <span className="num text-center text-sm text-muted-foreground">
                    {it.quantity} × {formatMoney(it.price)}
                  </span>
                  <span className="num min-w-16 text-end font-bold">{formatMoney(it.quantity * it.price)}</span>
                </li>
              ))}
            </ul>
            <dl className="grid grid-cols-2 gap-y-1.5 text-base">
              <dt className="text-muted-foreground">الإجمالي</dt>
              <dd className="num text-end">{formatMoney(invoiceSubtotal(invoice))}</dd>
              {invoice.discount > 0 && (
                <>
                  <dt className="text-muted-foreground">الخصم</dt>
                  <dd className="num text-end">{formatMoney(invoice.discount)}</dd>
                </>
              )}
              <dt className="font-bold">الصافي</dt>
              <dd className="num text-end font-bold">{formatMoney(invoiceTotal(invoice))}</dd>
              <dt className="text-muted-foreground">المدفوع</dt>
              <dd className="num text-end text-success">{formatMoney(invoice.paid)}</dd>
              {invoiceRemaining(invoice) > 0 && (
                <>
                  <dt className="text-muted-foreground">المتبقي</dt>
                  <dd className="num text-end font-bold text-danger">{formatMoney(invoiceRemaining(invoice))}</dd>
                </>
              )}
            </dl>
            {invoice.type === 'sale' && (
              <Button
                variant="secondary"
                className="h-12 w-full text-base"
                onClick={() => {
                  setEditingInvoice(invoice.id)
                  onOpenChange(false)
                  void navigate({ to: '/sale' })
                }}
              >
                <Pencil className="size-5" /> تعديل في شاشة البيع
              </Button>
            )}
            <div className="grid grid-cols-2 gap-2">
              <Button
                className="h-12 bg-success text-base text-white hover:bg-success/90"
                onClick={() =>
                  shareOnWhatsApp(
                    invoiceMessage(invoice, settings.printer.shopName, customer, customer ? customerBalance(customer.id) : undefined),
                    customer?.phone,
                  )
                }
              >
                <Share2 className="size-5" /> إرسال
              </Button>
              <Button
                variant="outline"
                className="h-12 text-base"
                onClick={() => {
                  void reportPrint(printInvoice(invoice, customer, settings.printer))
                }}
              >
                <Printer className="size-5" /> طباعة
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
