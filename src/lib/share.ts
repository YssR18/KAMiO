import { toast } from 'sonner'

import { invoiceTypeLabel } from './format'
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
