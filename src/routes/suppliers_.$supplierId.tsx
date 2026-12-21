import * as React from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { FileText, HandCoins, MapPin, Pencil, Phone, Plus, Printer, ReceiptText, Share2 } from 'lucide-react'
import { toast } from 'sonner'

import { EntryDialog } from '@/components/app/EntryDialog'
import { InvoiceDetailDialog } from '@/components/app/InvoiceDetailDialog'
import { ProfileCard } from '@/components/app/ProfileCard'
import { ReceiptImageDialog } from '@/components/app/ReceiptImageDialog'
import { EmptyState, Screen, ScreenHeader } from '@/components/app/Screen'
import { SupplierDialog } from '@/components/app/Suppliers'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { formatDateTime, formatMoney, invoiceRemaining, invoiceTotal, invoiceTypeLabel } from '@/lib/format'
import { supplierEntryReceipt, type ReceiptLine } from '@/lib/receipt'
import { printSupplierReceipt, reportPrint, shareLinesImage } from '@/lib/share'
import { useStore } from '@/lib/store'
import type { Invoice, SupplierEntry } from '@/lib/types'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/suppliers_/$supplierId')({
  component: SupplierScreen,
})

type Tx = { kind: 'invoice'; date: string; invoice: Invoice } | { kind: 'entry'; date: string; entry: SupplierEntry }

function SupplierScreen() {
  const { supplierId } = Route.useParams()
  const { suppliers, invoices, supplierEntries, supplierBalance, addSupplierEntry, settings } = useStore()
  const supplier = suppliers.find((s) => s.id === supplierId)
  const [entryKind, setEntryKind] = React.useState<'payment' | 'debt' | null>(null)
  const [editOpen, setEditOpen] = React.useState(false)
  const [selected, setSelected] = React.useState<SupplierEntry | null>(null)
  const [openInvoice, setOpenInvoice] = React.useState<Invoice | null>(null)
  const [voucher, setVoucher] = React.useState<ReceiptLine[] | null>(null)

  if (!supplier) return null
  const balance = supplierBalance(supplier.id)

  const txs: Tx[] = [
    ...invoices.filter((i) => i.type === 'purchase' && i.partyName === supplier.name).map((invoice) => ({ kind: 'invoice' as const, date: invoice.date, invoice })),
    ...supplierEntries.filter((e) => e.supplierId === supplier.id).map((entry) => ({ kind: 'entry' as const, date: entry.date, entry })),
  ].sort((a, b) => b.date.localeCompare(a.date))

  return (
    <Screen>
      <ScreenHeader title={supplier.name} back="/customers" />

      <ProfileCard tone="green">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-2xl font-extrabold">{supplier.name}</h2>
          <Button variant="outline" size="icon" className="border-white/30 bg-white/15 text-white hover:bg-white/25 hover:text-white" aria-label="تعديل المورد" onClick={() => setEditOpen(true)}>
            <Pencil className="size-4" />
          </Button>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="flex min-w-0 items-center gap-2 rounded-2xl border p-3">
            <Phone className="size-4 shrink-0 text-muted-foreground" />
            <span dir="ltr" className="num truncate">{supplier.phone || '—'}</span>
          </div>
          <div className="flex min-w-0 items-center gap-2 rounded-2xl border p-3">
            <MapPin className="size-4 shrink-0 text-muted-foreground" />
            <span className="truncate">{supplier.address || '—'}</span>
          </div>
        </div>
        <div className="mt-4 rounded-2xl bg-muted p-4 text-center">
          <p className={cn('num text-3xl font-extrabold', balance > 0 ? 'text-danger' : 'text-success')}>{formatMoney(Math.abs(balance))}</p>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button className="h-14 bg-danger text-base font-bold text-white hover:bg-danger/90" onClick={() => setEntryKind('debt')}>
            <Plus className="size-5" /> إضافة دين
          </Button>
          <Button className="h-14 bg-success text-base font-bold text-white hover:bg-success/90" onClick={() => setEntryKind('payment')}>
            <HandCoins className="size-5" /> تسديد
          </Button>
        </div>
      </ProfileCard>

      <h3 className="px-4 pb-2 text-lg font-bold">التعاملات</h3>
      {txs.length === 0 ? (
        <EmptyState icon={<ReceiptText />} title="لا توجد تعاملات" hint="فواتير المشتريات باسم هذا المورد تظهر هنا" />
      ) : (
        <ul className="mx-4 mb-6 divide-y rounded-2xl border">
          {txs.map((tx) => {
            const isInv = tx.kind === 'invoice'
            const title = isInv ? `${invoiceTypeLabel[tx.invoice.type]} #${tx.invoice.number}` : tx.entry.kind === 'payment' ? 'تسديد للمورد' : 'دين يدوي'
            const amount = isInv ? invoiceTotal(tx.invoice) : tx.entry.amount
            const tone = isInv ? (invoiceRemaining(tx.invoice) > 0 ? 'text-danger' : 'text-success') : tx.entry.kind === 'payment' ? 'text-success' : 'text-danger'
            return (
              <li key={isInv ? tx.invoice.id : tx.entry.id}>
                <button className="flex w-full items-center gap-3 px-4 py-3 text-start hover:bg-accent/60" onClick={() => (isInv ? setOpenInvoice(tx.invoice) : setSelected(tx.entry))}>
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted">
                    {isInv ? <FileText className="size-5" /> : <HandCoins className="size-5" />}
                  </span>
                  <span className="flex-1">
                    <span className="block font-semibold">{title}</span>
                    <span className="block text-xs text-muted-foreground">{formatDateTime(tx.date)}</span>
                  </span>
                  <span className={cn('num font-bold', tone)}>
                    {!isInv && tx.entry.kind === 'payment' ? '−' : ''}
                    {formatMoney(amount)}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <Dialog open={selected !== null} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-w-sm">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle className="text-xl">{selected.kind === 'payment' ? 'تسديد للمورد' : 'دين يدوي'}</DialogTitle>
                <DialogDescription>{formatDateTime(selected.date)}</DialogDescription>
              </DialogHeader>
              <dl className="grid grid-cols-2 gap-y-2 rounded-xl border p-4 text-base">
                <dt className="text-muted-foreground">المبلغ</dt>
                <dd className={cn('num text-end font-bold', selected.kind === 'payment' ? 'text-success' : 'text-danger')}>{formatMoney(selected.amount)}</dd>
                <dt className="text-muted-foreground">ملاحظة</dt>
                <dd className="text-end">{selected.note || '—'}</dd>
              </dl>
              <Button className="h-12 text-base" onClick={() => setVoucher(supplierEntryReceipt(selected, supplier, settings.printer, balance))}>
                <ReceiptText className="size-5" /> السند
              </Button>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  className="h-12 bg-success text-base text-white hover:bg-success/90"
                  onClick={() => void shareLinesImage(supplierEntryReceipt(selected, supplier, settings.printer, balance), settings.printer, selected.kind === 'payment' ? 'سند دفع للمورد' : 'سند دين للمورد', 'sanad')}
                >
                  <Share2 className="size-5" /> إرسال
                </Button>
                <Button variant="outline" className="h-12 text-base" onClick={() => void reportPrint(printSupplierReceipt(selected, supplier, settings.printer, balance))}>
                  <Printer className="size-5" /> طباعة
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <ReceiptImageDialog lines={voucher} title={selected?.kind === 'payment' ? 'سند دفع للمورد' : 'سند دين للمورد'} onClose={() => setVoucher(null)} />

      <InvoiceDetailDialog invoice={openInvoice} onOpenChange={(o) => !o && setOpenInvoice(null)} />

      <SupplierDialog value={editOpen ? supplier : null} onClose={() => setEditOpen(false)} />

      <EntryDialog
        kind={entryKind}
        paymentHint="مبلغ دفعته للمورد"
        debtHint="مبلغ يُضاف إلى ما عليك للمورد"
        onClose={() => setEntryKind(null)}
        onSave={(amount, note) => {
          addSupplierEntry({ supplierId: supplier.id, kind: entryKind!, amount, note })
          toast.success(entryKind === 'payment' ? 'تم تسجيل التسديد' : 'تمت إضافة الدين')
          setEntryKind(null)
        }}
      />
    </Screen>
  )
}
