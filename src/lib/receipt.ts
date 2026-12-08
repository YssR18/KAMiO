/** A receipt as a list of lines. The same list is drawn as HTML (browser) or as a bitmap (thermal printer). */
import { formatDateTime, formatMoney, invoiceSubtotal, invoiceTotal, invoiceTypeLabel } from './format'
import type { AccountEntry, Customer, Invoice, PrinterSettings } from './types'

export type ReceiptLine =
  | { t: 'title'; text: string }
  | { t: 'center'; text: string }
  | { t: 'text'; text: string }
  | { t: 'row'; label: string; value: string; bold?: boolean }
  | { t: 'item'; name: string; detail: string; value: string }
  | { t: 'rule' }

export function invoiceReceipt(
  inv: Invoice,
  customer: Customer | undefined,
  printer: PrinterSettings,
  balance?: { old: number; next: number },
): ReceiptLine[] {
  const lines: ReceiptLine[] = [
    { t: 'title', text: printer.shopName },
    { t: 'center', text: `${invoiceTypeLabel[inv.type]} رقم ${inv.number}` },
    { t: 'center', text: formatDateTime(inv.date) },
  ]
  if (customer) lines.push({ t: 'text', text: `العميل: ${customer.name}` })
  else if (inv.partyName) lines.push({ t: 'text', text: `المورد: ${inv.partyName}` })
  lines.push({ t: 'rule' })
  for (const it of inv.items) {
    lines.push({ t: 'item', name: it.name, detail: `${it.quantity} × ${it.price}`, value: formatMoney(it.quantity * it.price) })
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
  return lines
}

export function entryReceipt(entry: AccountEntry, customer: Customer, printer: PrinterSettings, balanceAfter: number): ReceiptLine[] {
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

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/** HTML body used by the browser print dialog. */
export function receiptHtml(lines: ReceiptLine[]) {
  const out: string[] = []
  let rows: string[] = []
  const flush = () => {
    if (rows.length) out.push(`<table>${rows.join('')}</table>`)
    rows = []
  }
  for (const l of lines) {
    if (l.t === 'row') rows.push(`<tr${l.bold ? ' class="b"' : ''}><td>${esc(l.label)}</td><td>${esc(l.value)}</td></tr>`)
    else if (l.t === 'item') rows.push(`<tr><td>${esc(l.name)}<br>${esc(l.detail)}</td><td>${esc(l.value)}</td></tr>`)
    else {
      flush()
      if (l.t === 'title') out.push(`<h1>${esc(l.text)}</h1>`)
      else if (l.t === 'center') out.push(`<p class="c">${esc(l.text)}</p>`)
      else if (l.t === 'text') out.push(`<p>${esc(l.text)}</p>`)
      else out.push('<hr>')
    }
  }
  flush()
  return out.join('\n')
}
