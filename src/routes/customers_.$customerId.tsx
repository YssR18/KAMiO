import * as React from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { FileText, HandCoins, MapPin, Pencil, Phone, Plus, Printer, ReceiptText, Share2 } from 'lucide-react'
import { toast } from 'sonner'

import { EntryDialog } from '@/components/app/EntryDialog'
import { InvoiceDetailDialog } from '@/components/app/InvoiceDetailDialog'
import { ProfileCard } from '@/components/app/ProfileCard'
import { ReceiptImageDialog } from '@/components/app/ReceiptImageDialog'
import { EmptyState, Pill, Screen, ScreenHeader } from '@/components/app/Screen'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { debtTone, formatDateTime, formatMoney, invoiceRemaining, invoiceTotal, invoiceTypeLabel } from '@/lib/format'
import { balanceSteps } from '@/lib/ledger'
import { entryReceipt, invoiceReceipt, type ReceiptLine } from '@/lib/receipt'
import { printReceipt, reportPrint, shareLinesImage } from '@/lib/share'
import { useStore } from '@/lib/store'
import type { AccountEntry, Customer, Invoice } from '@/lib/types'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/customers_/$customerId')({
  component: CustomerScreen,
})

type Tx = { kind: 'invoice'; date: string; invoice: Invoice } | { kind: 'entry'; date: string; entry: AccountEntry }

function CustomerScreen() {
  const { customerId } = Route.useParams()
  const { customers, invoices, entries, customerBalance, addEntry, updateCustomer, settings } = useStore()
  const customer = customers.find((c) => c.id === customerId)
  const [entryKind, setEntryKind] = React.useState<'payment' | 'debt' | null>(null)
  const [selected, setSelected] = React.useState<Tx | null>(null)
  const [openInvoice, setOpenInvoice] = React.useState<Invoice | null>(null)
  const [editOpen, setEditOpen] = React.useState(false)
  const [voucher, setVoucher] = React.useState<ReceiptLine[] | null>(null)

  // Not found yet while saved data is still loading
  if (!customer) return null

  const balance = customerBalance(customer.id)
  const steps = balanceSteps(customer, invoices, entries)
  const t = debtTone(customer, balance)

  const txs: Tx[] = [
    ...invoices.filter((i) => i.customerId === customer.id).map((invoice) => ({ kind: 'invoice' as const, date: invoice.date, invoice })),
    ...entries.filter((e) => e.customerId === customer.id).map((entry) => ({ kind: 'entry' as const, date: entry.date, entry })),
  ].sort((a, b) => b.date.localeCompare(a.date))

  /** Sends the voucher / invoice as a picture through the share sheet. */
  const shareTx = (tx: Tx) => {
    const st = steps.get(tx.kind === 'invoice' ? `invoice:${tx.invoice.id}` : `entry:${tx.entry.id}`)
    const lines =
      tx.kind === 'entry'
        ? entryReceipt(tx.entry, customer, settings.printer, balance)
        : invoiceReceipt(tx.invoice, customer, settings.printer, st ? { old: st.before, next: st.after } : undefined)
    const title = tx.kind === 'entry' ? (tx.entry.kind === 'payment' ? 'سند قبض' : 'سند دين') : `${invoiceTypeLabel[tx.invoice.type]} رقم ${tx.invoice.number}`
    void shareLinesImage(lines, settings.printer, title, 'sanad')
  }

  return (
    <Screen>
      <ScreenHeader title={customer.name} back="/customers" />

      <ProfileCard tone="navy">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-extrabold">{customer.name}</h2>
          </div>
          <div className="flex items-center gap-2">{t.label !== 'عليه دين' && <Pill tone={t.tone}>{t.label}</Pill>}<Button variant="outline" size="icon" className="border-white/30 bg-white/15 text-white hover:bg-white/25 hover:text-white" aria-label="تعديل العميل" onClick={() => setEditOpen(true)}><Pencil className="size-4" /></Button></div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="flex min-w-0 items-center gap-2 rounded-2xl border p-3">
            <Phone className="size-4 shrink-0 text-muted-foreground" />
            <span dir="ltr" className="num truncate">{customer.phone || '—'}</span>
          </div>
          <div className="flex min-w-0 items-center gap-2 rounded-2xl border p-3">
            <MapPin className="size-4 shrink-0 text-muted-foreground" />
            <span className="truncate">{customer.address || '—'}</span>
          </div>
        </div>
        <div className="mt-4 rounded-2xl bg-muted p-4 text-center">
          <p className={cn('num text-3xl font-extrabold', balance > 0 ? 'text-danger' : 'text-success')}>{formatMoney(balance)}</p>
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
        <EmptyState icon={<ReceiptText />} title="لا توجد تعاملات" />
      ) : (
        <ul className="mx-4 mb-6 divide-y rounded-2xl border">
          {txs.map((tx) => {
            const isInv = tx.kind === 'invoice'
            const title = isInv ? `${invoiceTypeLabel[tx.invoice.type]} #${tx.invoice.number}` : tx.entry.kind === 'payment' ? 'تسديد' : 'دين يدوي'
            const amount = isInv ? invoiceTotal(tx.invoice) : tx.entry.amount
            const tone = isInv
              ? tx.invoice.type === 'order'
                ? 'text-warning'
                : invoiceRemaining(tx.invoice) > 0
                  ? 'text-danger'
                  : 'text-success'
              : tx.entry.kind === 'payment'
                ? 'text-success'
                : 'text-danger'
            return (
              <li key={isInv ? tx.invoice.id : tx.entry.id}>
                <button className="flex w-full items-center gap-3 px-4 py-3 text-start hover:bg-accent/60" onClick={() => setSelected(tx)}>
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

      {/* Transaction overlay */}
      <Dialog open={selected !== null} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-w-sm">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle className="text-xl">
                  {selected.kind === 'invoice'
                    ? `${invoiceTypeLabel[selected.invoice.type]} #${selected.invoice.number}`
                    : selected.entry.kind === 'payment'
                      ? 'معاملة تسديد'
                      : 'دين يدوي'}
                </DialogTitle>
                <DialogDescription>{formatDateTime(selected.date)}</DialogDescription>
              </DialogHeader>
              <dl className="grid grid-cols-2 gap-y-2 rounded-xl border p-4 text-base">
                {selected.kind === 'invoice' ? (
                  <>
                    <dt className="text-muted-foreground">الإجمالي</dt>
                    <dd className="num text-end font-bold">{formatMoney(invoiceTotal(selected.invoice))}</dd>
                    <dt className="text-muted-foreground">المدفوع</dt>
                    <dd className="num text-end text-success">{formatMoney(selected.invoice.paid)}</dd>
                    <dt className="text-muted-foreground">المتبقي</dt>
                    <dd className={cn('num text-end font-bold', invoiceRemaining(selected.invoice) > 0 ? 'text-danger' : 'text-success')}>
                      {formatMoney(invoiceRemaining(selected.invoice))}
                    </dd>
                    <dt className="text-muted-foreground">عدد المنتجات</dt>
                    <dd className="num text-end">{selected.invoice.items.length}</dd>
                  </>
                ) : (
                  <>
                    <dt className="text-muted-foreground">المبلغ</dt>
                    <dd className={cn('num text-end font-bold', selected.entry.kind === 'payment' ? 'text-success' : 'text-danger')}>
                      {formatMoney(selected.entry.amount)}
                    </dd>
                    <dt className="text-muted-foreground">ملاحظة</dt>
                    <dd className="text-end">{selected.entry.note || '—'}</dd>
                  </>
                )}
              </dl>
              {(() => {
                const st = steps.get(selected.kind === 'invoice' ? `invoice:${selected.invoice.id}` : `entry:${selected.entry.id}`)
                if (!st) return null
                return (
                  <dl className="grid grid-cols-2 gap-y-2 rounded-xl bg-muted p-4 text-base">
                    <dt className="text-muted-foreground">الرصيد قبل المعاملة</dt>
                    <dd className="num text-end font-bold">{formatMoney(st.before)}</dd>
                    <dt className="text-muted-foreground">الرصيد بعد المعاملة</dt>
                    <dd className={cn('num text-end font-bold', st.after > 0 ? 'text-danger' : 'text-success')}>{formatMoney(st.after)}</dd>
                  </dl>
                )
              })()}
              <div className="grid gap-2">
                {selected.kind === 'invoice' ? (
                  <Button className="h-12 text-base" onClick={() => { setOpenInvoice(selected.invoice); setSelected(null) }}>
                    <FileText className="size-5" /> فتح الفاتورة
                  </Button>
                ) : (
                  <Button className="h-12 text-base" onClick={() => setVoucher(entryReceipt(selected.entry, customer, settings.printer, balance))}>
                    <ReceiptText className="size-5" /> السند
                  </Button>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <Button className="h-12 bg-success text-base text-white hover:bg-success/90" onClick={() => void shareTx(selected)}>
                    <Share2 className="size-5" /> إرسال
                  </Button>
                  <Button
                    variant="outline"
                    className="h-12 text-base"
                    onClick={() => {
                      if (selected.kind === 'entry') void reportPrint(printReceipt(selected.entry, customer, settings.printer, balance))
                      else setOpenInvoice(selected.invoice)
                    }}
                  >
                    <Printer className="size-5" /> طباعة
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <ReceiptImageDialog lines={voucher} title={selected?.kind === 'entry' && selected.entry.kind === 'payment' ? 'سند قبض' : 'سند دين'} onClose={() => setVoucher(null)} />

      <EditCustomerDialog
        key={customer.id + String(editOpen)}
        open={editOpen}
        customer={customer}
        onClose={() => setEditOpen(false)}
        onSave={(patch) => {
          updateCustomer(customer.id, patch)
          toast.success('تم حفظ التعديل')
          setEditOpen(false)
        }}
      />

      <InvoiceDetailDialog invoice={openInvoice} onOpenChange={(o) => !o && setOpenInvoice(null)} />

      <EntryDialog
        kind={entryKind}
        onClose={() => setEntryKind(null)}
        onSave={(amount, note) => {
          addEntry({ customerId: customer.id, kind: entryKind!, amount, note })
          toast.success(entryKind === 'payment' ? 'تم تسجيل التسديد' : 'تمت إضافة الدين')
          setEntryKind(null)
        }}
      />
    </Screen>
  )
}

function EditCustomerDialog({ open, customer, onClose, onSave }: { open: boolean; customer: Customer; onClose: () => void; onSave: (patch: Partial<Customer>) => void }) {
  const [name, setName] = React.useState(customer.name)
  const [phone, setPhone] = React.useState(customer.phone)
  const [address, setAddress] = React.useState(customer.address)
  const [canBorrow, setCanBorrow] = React.useState(customer.canBorrow)
  const [limit, setLimit] = React.useState(customer.creditLimit ? String(customer.creditLimit) : '')
  const [opening, setOpening] = React.useState(customer.openingBalance ? String(customer.openingBalance) : '')

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] max-w-sm overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl">تعديل العميل</DialogTitle>
          <DialogDescription>عدّل المعلومات ثم احفظ</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (!name.trim()) return
            onSave({
              name: name.trim(),
              phone: phone.trim(),
              address: address.trim(),
              canBorrow,
              creditLimit: canBorrow && Number(limit) > 0 ? Number(limit) : undefined,
              openingBalance: Number(opening) || 0,
            })
          }}
        >
          <Label htmlFor="e-name">الاسم</Label>
          <Input id="e-name" value={name} onChange={(e) => setName(e.target.value)} className="h-12 text-base" />
          <Label htmlFor="e-phone">الهاتف</Label>
          <Input id="e-phone" type="tel" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} className="h-12 text-end text-base" />
          <Label htmlFor="e-address">العنوان</Label>
          <Input id="e-address" value={address} onChange={(e) => setAddress(e.target.value)} className="h-12 text-base" />
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="الاستدانة">
            <button type="button" role="radio" aria-checked={canBorrow} onClick={() => setCanBorrow(true)} className={cn('h-12 rounded-xl border-2 text-sm font-bold', canBorrow ? 'border-success bg-success-soft text-success' : 'text-muted-foreground')}>
              مسموح بالاستدانة
            </button>
            <button type="button" role="radio" aria-checked={!canBorrow} onClick={() => setCanBorrow(false)} className={cn('h-12 rounded-xl border-2 text-sm font-bold', !canBorrow ? 'border-danger bg-danger-soft text-danger' : 'text-muted-foreground')}>
              ممنوع من الاستدانة
            </button>
          </div>
          {canBorrow && (
            <>
              <Label htmlFor="e-limit">الحد الأقصى للاستدانة</Label>
              <Input id="e-limit" inputMode="decimal" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="بدون حد" className="num h-12 text-base" />
            </>
          )}
          <Label htmlFor="e-open">الرصيد الافتتاحي</Label>
          <Input id="e-open" inputMode="decimal" value={opening} onChange={(e) => setOpening(e.target.value)} placeholder="0" className="num h-12 text-base" />
          <Button type="submit" disabled={!name.trim()} className="h-12 text-base font-bold">حفظ</Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
