import * as React from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { FileText, HandCoins, MapPin, Pencil, Phone, Plus, Printer, ReceiptText, Share2 } from 'lucide-react'
import { toast } from 'sonner'

import { InvoiceDetailDialog } from '@/components/app/InvoiceDetailDialog'
import { EmptyState, Pill, Screen, ScreenHeader } from '@/components/app/Screen'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { debtTone, formatDate, formatDateTime, formatMoney, invoiceRemaining, invoiceTotal, invoiceTypeLabel } from '@/lib/format'
import { balanceSteps } from '@/lib/ledger'
import { printReceipt, reportPrint, shareOnWhatsApp } from '@/lib/share'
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

  // Not found yet while saved data is still loading
  if (!customer) return null

  const balance = customerBalance(customer.id)
  const steps = balanceSteps(customer, invoices, entries)
  const t = debtTone(customer, balance)

  const txs: Tx[] = [
    ...invoices.filter((i) => i.customerId === customer.id).map((invoice) => ({ kind: 'invoice' as const, date: invoice.date, invoice })),
    ...entries.filter((e) => e.customerId === customer.id).map((entry) => ({ kind: 'entry' as const, date: entry.date, entry })),
  ].sort((a, b) => b.date.localeCompare(a.date))

  const shareTx = (tx: Tx) => {
    const text =
      tx.kind === 'entry'
        ? `*${settings.printer.shopName}*\n${tx.entry.kind === 'payment' ? 'سند قبض' : 'سند دين'}\nالعميل: ${customer.name}\nالمبلغ: ${formatMoney(tx.entry.amount)}\nالتاريخ: ${formatDate(tx.entry.date)}\nرصيد حسابك: ${formatMoney(balance)}`
        : `*${settings.printer.shopName}*\n${invoiceTypeLabel[tx.invoice.type]} رقم ${tx.invoice.number}\nالإجمالي: ${formatMoney(invoiceTotal(tx.invoice))}\nالمدفوع: ${formatMoney(tx.invoice.paid)}\nرصيد حسابك: ${formatMoney(balance)}`
    shareOnWhatsApp(text, customer.phone)
  }

  return (
    <Screen>
      <ScreenHeader title={customer.name} back="/customers" />

      <section className="m-4 rounded-3xl border-2 bg-card p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-2xl font-extrabold">{customer.name}</h2>
          </div>
          <div className="flex items-center gap-2">{t.label !== 'عليه دين' && <Pill tone={t.tone}>{t.label}</Pill>}<Button variant="outline" size="icon" aria-label="تعديل العميل" onClick={() => setEditOpen(true)}><Pencil className="size-4" /></Button></div>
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
          <p className="text-sm text-muted-foreground">الدين الحالي</p>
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
      </section>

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
                  <Button className="h-12 text-base" onClick={() => void reportPrint(printReceipt(selected.entry, customer, settings.printer, balance))}>
                    <ReceiptText className="size-5" /> السند
                  </Button>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <Button className="h-12 bg-success text-base text-white hover:bg-success/90" onClick={() => shareTx(selected)}>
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

function EntryDialog({ kind, onClose, onSave }: { kind: 'payment' | 'debt' | null; onClose: () => void; onSave: (amount: number, note: string) => void }) {
  const [amount, setAmount] = React.useState('')
  const [note, setNote] = React.useState('')
  React.useEffect(() => {
    setAmount('')
    setNote('')
  }, [kind])
  const value = Number(amount.replace(',', '.'))

  return (
    <Dialog open={kind !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-xl">{kind === 'payment' ? 'تسديد' : 'إضافة دين'}</DialogTitle>
          <DialogDescription>{kind === 'payment' ? 'مبلغ استلمته من العميل' : 'مبلغ يُضاف إلى دين العميل'}</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (value > 0) onSave(value, note.trim())
          }}
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor="amount">المبلغ</Label>
            <Input id="amount" inputMode="decimal" autoFocus value={amount} onChange={(e) => setAmount(e.target.value)} className="num h-14 text-center text-2xl font-bold" />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="note">ملاحظة</Label>
            <Input id="note" value={note} onChange={(e) => setNote(e.target.value)} className="h-12 text-base" />
          </div>
          <Button
            type="submit"
            disabled={!(value > 0)}
            className={cn('h-14 text-lg font-bold text-white', kind === 'payment' ? 'bg-success hover:bg-success/90' : 'bg-danger hover:bg-danger/90')}
          >
            حفظ
          </Button>
        </form>
      </DialogContent>
    </Dialog>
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
