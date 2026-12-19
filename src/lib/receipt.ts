/** A receipt as a list of lines. The same list is drawn as HTML (browser) or as a bitmap (thermal printer). */
import { drawBarcode } from './barcode'
import { formatDateTime, formatMoney as money, formatNumber, invoiceSubtotal, invoiceTotal, invoiceTypeLabel } from './format'
import type { AccountEntry, Customer, Invoice, PrinterSettings, Product, Supplier, SupplierEntry } from './types'

export type ReceiptLine =
  | { t: 'title'; text: string }
  | { t: 'center'; text: string; bold?: boolean }
  | { t: 'barcode'; code: string; height?: number }
  | { t: 'text'; text: string }
  | { t: 'row'; label: string; value: string; bold?: boolean }
  /** One table row: product name, quantity, unit price, total (right to left). `head` marks the heading row. */
  | { t: 'cols'; cells: [string, string, string, string]; head?: boolean }
  | { t: 'rule' }

const moneyFor = (printer: PrinterSettings) => (n: number) => money(n, printer.showCurrency !== false)

export function invoiceReceipt(
  inv: Invoice,
  customer: Customer | undefined,
  printer: PrinterSettings,
  balance?: { old: number; next: number },
): ReceiptLine[] {
  const formatMoney = moneyFor(printer)
  const lines: ReceiptLine[] = [
    { t: 'title', text: printer.shopName },
    { t: 'center', text: `${invoiceTypeLabel[inv.type]} رقم ${inv.number}` },
    { t: 'center', text: formatDateTime(inv.date) },
  ]
  if (customer) lines.push({ t: 'text', text: `العميل: ${customer.name}` })
  else if (inv.partyName) lines.push({ t: 'text', text: `المورد: ${inv.partyName}` })
  lines.push({ t: 'rule' })
  lines.push({ t: 'cols', head: true, cells: ['المنتج', 'الكمية', 'السعر', 'المجموع'] })
  lines.push({ t: 'rule' })
  for (const it of inv.items) {
    lines.push({ t: 'cols', cells: [it.name, formatNumber(it.quantity), formatNumber(it.price), formatNumber(it.quantity * it.price)] })
  }
  lines.push({ t: 'rule' })
  lines.push({ t: 'row', label: 'الإجمالي', value: formatMoney(invoiceSubtotal(inv)) })
  if (inv.discount) lines.push({ t: 'row', label: 'الخصم', value: formatMoney(inv.discount) })
  lines.push({ t: 'row', label: 'الصافي', value: formatMoney(invoiceTotal(inv)), bold: true })
  lines.push({ t: 'row', label: 'المدفوع', value: formatMoney(inv.paid) })
  if (balance) {
    lines.push({ t: 'row', label: 'الحساب القديم', value: formatMoney(balance.old) })
    lines.push({ t: 'row', label: 'الحساب الجديد', value: formatMoney(balance.next), bold: true })
  }
  lines.push({ t: 'rule' }, { t: 'center', text: printer.footer })
  // The invoice number as a barcode: scanning it in the invoices screen opens the invoice (edit / return).
  lines.push({ t: 'barcode', code: String(inv.number), height: 80 })
  return lines
}

export function entryReceipt(entry: AccountEntry, customer: Customer, printer: PrinterSettings, balanceAfter: number): ReceiptLine[] {
  const formatMoney = moneyFor(printer)
  const lines: ReceiptLine[] = [
    { t: 'title', text: printer.shopName },
    { t: 'center', text: entry.kind === 'payment' ? 'سند قبض' : 'سند دين' },
    { t: 'center', text: formatDateTime(entry.date) },
    { t: 'text', text: `العميل: ${customer.name}` },
    { t: 'rule' },
    { t: 'row', label: 'المبلغ', value: formatMoney(entry.amount), bold: true },
    { t: 'row', label: 'الرصيد الحالي', value: formatMoney(balanceAfter) },
  ]
  if (entry.note) lines.push({ t: 'text', text: entry.note })
  lines.push({ t: 'rule' }, { t: 'center', text: printer.footer })
  return lines
}

/** Payment / debt voucher for a supplier account. */
export function supplierEntryReceipt(entry: SupplierEntry, supplier: Supplier, printer: PrinterSettings, balanceAfter: number): ReceiptLine[] {
  const formatMoney = moneyFor(printer)
  const lines: ReceiptLine[] = [
    { t: 'title', text: printer.shopName },
    { t: 'center', text: entry.kind === 'payment' ? 'سند دفع للمورد' : 'سند دين للمورد' },
    { t: 'center', text: formatDateTime(entry.date) },
    { t: 'text', text: `المورد: ${supplier.name}` },
    { t: 'rule' },
    { t: 'row', label: 'المبلغ', value: formatMoney(entry.amount), bold: true },
    { t: 'row', label: 'المتبقي للمورد', value: formatMoney(balanceAfter) },
  ]
  if (entry.note) lines.push({ t: 'text', text: entry.note })
  lines.push({ t: 'rule' }, { t: 'center', text: printer.footer })
  return lines
}

/** One barcode label: name, bars with the number, price. */
export function labelReceipt(product: Product, printer: PrinterSettings, level: 0 | 1 | 2 = 0): ReceiptLine[] {
  const lines: ReceiptLine[] = []
  if (printer.labelName !== false) lines.push({ t: 'center', text: product.name, bold: true })
  lines.push({ t: 'barcode', code: product.barcode })
  if (printer.labelPrice !== false) lines.push({ t: 'center', text: money(product.prices[level], printer.showCurrency !== false), bold: true })
  lines.push({ t: 'rule' })
  return lines
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/** PNG data-URL image of a barcode for the browser print dialog (browser only). */
function barcodeImg(code: string, height?: number) {
  if (typeof document === 'undefined') return ''
  const c = drawBarcode(code, 300, height)
  return c ? `<img src="${c.toDataURL('image/png')}" style="max-width:100%">` : esc(code)
}

/** HTML body used by the browser print dialog. */
export function receiptHtml(lines: ReceiptLine[]) {
  const out: string[] = []
  let rows: string[] = []
  let cols = false
  const flush = () => {
    if (rows.length) out.push(`<table${cols ? ' class="t"' : ''}>${rows.join('')}</table>`)
    rows = []
    cols = false
  }
  for (const l of lines) {
    if (l.t !== 'cols' && cols) flush()
    if (l.t === 'row') rows.push(`<tr${l.bold ? ' class="b"' : ''}><td>${esc(l.label)}</td><td>${esc(l.value)}</td></tr>`)
    else if (l.t === 'cols') {
      if (!cols) flush()
      cols = true
      const [name, ...rest] = l.cells
      rows.push(`<tr${l.head ? ' class="b"' : ''}><td>${esc(name)}</td>${rest.map((c) => `<td class="n">${esc(c)}</td>`).join('')}</tr>`)
    } else {
      flush()
      if (l.t === 'title') out.push(`<h1>${esc(l.text)}</h1>`)
      else if (l.t === 'center') out.push(`<p class="c">${l.bold ? '<b>' : ''}${esc(l.text)}${l.bold ? '</b>' : ''}</p>`)
      else if (l.t === 'barcode') out.push(`<p class="c">${barcodeImg(l.code, l.height)}</p>`)
      else if (l.t === 'text') out.push(`<p>${esc(l.text)}</p>`)
      else out.push('<hr>')
    }
  }
  flush()
  return out.join('\n')
}
