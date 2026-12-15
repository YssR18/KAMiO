export type PriceLevel = 1 | 2 | 3

export interface Product {
  id: string
  name: string
  barcode: string
  buyPrice: number
  quantity: number
  /** Sale prices 1, 2 and 3 */
  prices: [number, number, number]
  /** Where the product came from: entered by hand or received from a supplier purchase */
  source: 'manual' | 'purchase'
  unit: string
  /** Free-text group such as "مواد غذائية"; empty when not classified */
  category?: string
}

export interface Customer {
  id: string
  name: string
  phone: string
  address: string
  canBorrow: boolean
  creditLimit?: number
  openingBalance: number
  createdAt: string
}

export type InvoiceType = 'sale' | 'purchase' | 'order'

export interface InvoiceItem {
  productId: string
  name: string
  quantity: number
  price: number
}

export interface Invoice {
  id: string
  number: number
  type: InvoiceType
  customerId?: string
  /** Supplier name for purchase invoices */
  partyName?: string
  items: InvoiceItem[]
  discount: number
  paid: number
  priceLevel: PriceLevel
  date: string
}

/** A manual entry on a customer account: a payment received or a debt added by hand */
export interface Supplier {
  id: string
  name: string
  phone: string
  address: string
  createdAt: string
}

/** A manual debt or payment on a supplier's account (purchase invoices count automatically). */
export interface SupplierEntry {
  id: string
  supplierId: string
  kind: 'payment' | 'debt'
  amount: number
  note: string
  date: string
}

export interface AccountEntry {
  id: string
  customerId: string
  kind: 'payment' | 'debt'
  amount: number
  note: string
  date: string
}

export interface PrinterSettings {
  name: string
  /** Bluetooth address of the paired thermal printer (Android app only) */
  address?: string
  paperWidth: '58' | '80'
  autoPrint: boolean
  shopName: string
  footer: string
  /** Show the currency symbol on printed receipts (default on) */
  showCurrency?: boolean
  /** Barcode labels: print the product name / the price under the bars (default on) */
  labelName?: boolean
  labelPrice?: boolean
}

export interface AppSettings {
  dark: boolean
  /** PBKDF2 hash of the 6-digit PIN and its salt; the PIN itself is never stored */
  pinHash: string
  pinSalt: string
  /** True until the owner changes the factory PIN (the login screen shows a hint meanwhile) */
  pinIsDefault: boolean
  fingerprint: boolean
  /** Name used when signing in with the fingerprint */
  lastUser?: string
  printer: PrinterSettings
  lastBackup?: string
  autoBackup: boolean
  /** Show the currency symbol everywhere in the app (default on) */
  showCurrency?: boolean
}
