import type { Customer, Invoice, InvoiceType } from './types'

const money = new Intl.NumberFormat('ar-DZ-u-nu-latn', { maximumFractionDigits: 2 })

let currencyVisible = true
/** App-wide switch for the currency suffix (set from the settings screen). */
export const isCurrencyVisible = () => currencyVisible
export const setCurrencyVisible = (on: boolean) => {
  currencyVisible = on
}
/** Format an amount with the currency suffix, e.g. "1,250 د.ج". `currency` overrides the app-wide switch (used by receipts). */
export const formatMoney = (n: number, currency: boolean = currencyVisible) => `${money.format(Math.round(n * 100) / 100)}${currency ? ' د.ج' : ''}`
export const formatNumber = (n: number) => money.format(n)

const dateFmt = new Intl.DateTimeFormat('ar-DZ-u-nu-latn', { day: 'numeric', month: 'short', year: 'numeric' })
const timeFmt = new Intl.DateTimeFormat('ar-DZ-u-nu-latn', { hour: '2-digit', minute: '2-digit' })
export const formatDate = (iso: string) => dateFmt.format(new Date(iso))
export const formatDateTime = (iso: string) => `${dateFmt.format(new Date(iso))} · ${timeFmt.format(new Date(iso))}`

export const invoiceSubtotal = (inv: Pick<Invoice, 'items'>) =>
  inv.items.reduce((sum, it) => sum + it.quantity * it.price, 0)
export const invoiceTotal = (inv: Pick<Invoice, 'items' | 'discount'>) => invoiceSubtotal(inv) - inv.discount
export const invoiceRemaining = (inv: Invoice) => Math.max(0, invoiceTotal(inv) - inv.paid)
export const isInvoicePaid = (inv: Invoice) => invoiceRemaining(inv) <= 0

export const invoiceTypeLabel: Record<InvoiceType, string> = {
  sale: 'فاتورة مبيعات',
  purchase: 'فاتورة مشتريات',
  order: 'فاتورة طلب',
}

/** Arabic letters and spaces only (used for the login username) */
export const ARABIC_NAME = /^[؀-ۿ\s]+$/

export const uid = () => Math.random().toString(36).slice(2, 10)

/** Colour + label for a customer's debt: green = clear, orange = near limit, red = owes / over limit */
export function debtTone(c: Customer, balance: number) {
  if (balance <= 0) return { tone: 'success' as const, label: balance < 0 ? 'له رصيد' : 'لا دين' }
  if (c.creditLimit && balance > c.creditLimit) return { tone: 'danger' as const, label: 'تجاوز الحد' }
  if (c.creditLimit && balance > c.creditLimit * 0.8) return { tone: 'warning' as const, label: 'قريب من الحد' }
  return { tone: 'danger' as const, label: 'عليه دين' }
}

/** Generates an internal EAN-13 barcode (prefix 200 = in-store use) that no other product uses. */
export function generateBarcode(taken: Iterable<string>) {
  const used = new Set(taken)
  for (;;) {
    const body = '200' + Array.from({ length: 9 }, () => Math.floor(Math.random() * 10)).join('')
    const sum = [...body].reduce((s, d, i) => s + Number(d) * (i % 2 === 0 ? 1 : 3), 0)
    const code = body + ((10 - (sum % 10)) % 10)
    if (!used.has(code)) return code
  }
}
