import { toast } from 'sonner'

import { formatMoney, invoiceTotal, invoiceTypeLabel } from './format'
import { openExternal } from './native'
import { printLines, type PrintResult } from './printer'
import { entryReceipt, invoiceReceipt, supplierEntryReceipt, type ReceiptLine } from './receipt'
import { receiptImage, shareReceiptImage } from './receiptImage'
import type { AccountEntry, Customer, Invoice, PrinterSettings, Supplier, SupplierEntry } from './types'

/** Sends a receipt as a picture through the share sheet; stays quiet when the person cancels. */
export async function shareLinesImage(lines: ReceiptLine[], printer: PrinterSettings, title: string, prefix = 'receipt') {
  try {
    const note = await shareReceiptImage(await receiptImage(lines, printer), title, prefix)
    if (note) toast.success(note)
  } catch (e) {
    if (!/cancel|abort/i.test(String((e as { message?: string })?.message ?? e))) toast.error('تعذر إرسال الصورة')
  }
}

export const shareInvoiceImage = (inv: Invoice, customer: Customer | undefined, printer: PrinterSettings, balance?: { old: number; next: number }) =>
  shareLinesImage(invoiceReceipt(inv, customer, printer, balance), printer, `${invoiceTypeLabel[inv.type]} رقم ${inv.number}`, 'invoice')

export function printInvoice(inv: Invoice, customer: Customer | undefined, printer: PrinterSettings, balance?: { old: number; next: number }): Promise<PrintResult> {
  return printLines(invoiceReceipt(inv, customer, printer, balance), printer)
}

export function printReceipt(entry: AccountEntry, customer: Customer, printer: PrinterSettings, balanceAfter: number): Promise<PrintResult> {
  return printLines(entryReceipt(entry, customer, printer, balanceAfter), printer)
}

export function printSupplierReceipt(entry: SupplierEntry, supplier: Supplier, printer: PrinterSettings, balanceAfter: number): Promise<PrintResult> {
  return printLines(supplierEntryReceipt(entry, supplier, printer, balanceAfter), printer)
}

/** Shows progress, then a success or error toast for a print attempt. */
export const reportPrint = (p: Promise<PrintResult>) => {
  const id = toast.loading('جارٍ الطباعة...')
  return p.then(
    (r) => {
      if (r.ok) toast.success('تمت الطباعة', { id })
      else toast.error(r.message, { id })
      return r.ok
    },
    () => {
      toast.error('تعذرت الطباعة', { id })
      return false
    },
  )
}

/** Opens WhatsApp with a ready-made message; the phone number is converted to international format (Algeria by default) */
export function shareOnWhatsApp(text: string, phone?: string) {
  let number = (phone ?? '').replace(/\D/g, '')
  if (number.startsWith('0')) number = `213${number.slice(1)}`
  void openExternal(`https://wa.me/${number}?text=${encodeURIComponent(text)}`)
}

export function invoiceMessage(inv: Invoice, shopName: string, customer?: Customer, newBalance?: number) {
  const lines = inv.items.map((it) => `• ${it.name}: ${it.quantity} × ${it.price} = ${formatMoney(it.quantity * it.price)}`)
  return [
    `*${shopName}*`,
    `${invoiceTypeLabel[inv.type]} رقم ${inv.number}`,
    customer ? `العميل: ${customer.name}` : '',
    '',
    ...lines,
    '',
    inv.discount ? `الخصم: ${formatMoney(inv.discount)}` : '',
    `الإجمالي: ${formatMoney(invoiceTotal(inv))}`,
    `المدفوع: ${formatMoney(inv.paid)}`,
    newBalance !== undefined ? `رصيد حسابك: ${formatMoney(newBalance)}` : '',
  ]
    .filter((l, i, arr) => l !== '' || (arr[i - 1] ?? '') !== '')
    .join('\n')
}
