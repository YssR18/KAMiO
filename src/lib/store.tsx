/**
 * App-wide state for the sales app. Everything is persisted on the device (see `storage.ts`).
 * The PIN is stored only as a salted hash (see `pin.ts`).
 */
import * as React from 'react'

import { DEMO_PIN, fixtureCustomers, fixtureEntries, fixtureInvoices, fixtureProducts, fixtureSettings } from './fixtures'
import { invoiceRemaining, setCurrencyVisible, uid } from './format'
import { initNative } from './native'
import { checkPin, makePinRecord } from './pin'
import { portableFromSnapshot, saveBackup, writeDailyBackup } from './backups'
import { readLocal, readMirror, writeLocal, writeMirror } from './storage'
import type {
  AccountEntry,
  AppSettings,
  BackupFile,
  Customer,
  Supplier,
  SupplierEntry,
  Invoice,
  Product,
} from './types'

export type { BackupFile }

interface StoreValue {
  user: string | null
  products: Product[]
  customers: Customer[]
  suppliers: Supplier[]
  supplierEntries: SupplierEntry[]
  /** Product groups added by the user (product categories in use are suggested too) */
  categories: string[]
  invoices: Invoice[]
  entries: AccountEntry[]
  settings: AppSettings
  /** Invoice currently loaded into the sale screen for editing */
  editingInvoiceId: string | null
  /** False until stored data has been read; screens must not show stale defaults before that */
  loaded: boolean
  login: (name: string, pin: string) => Promise<boolean>
  /** Signs in as the last user after a successful fingerprint check */
  loginWithFingerprint: () => boolean
  verifyPin: (pin: string) => Promise<boolean>
  changePin: (current: string, next: string) => Promise<boolean>
  logout: () => void
  toggleDark: () => void
  updateSettings: (patch: Partial<AppSettings>) => void
  addCustomer: (c: Omit<Customer, 'id' | 'createdAt'>) => Customer
  addSupplierEntry: (e: Omit<SupplierEntry, 'id' | 'date'>) => void
  /** What we still owe the supplier: unpaid purchase invoices + manual debts − payments (negative = they owe us) */
  supplierBalance: (supplierId: string) => number
  addSupplier: (s: Omit<Supplier, 'id' | 'createdAt'>) => Supplier
  updateSupplier: (id: string, patch: Partial<Omit<Supplier, 'id' | 'createdAt'>>) => void
  updateCustomer: (id: string, patch: Partial<Omit<Customer, 'id' | 'createdAt'>>) => void
  addEntry: (e: Omit<AccountEntry, 'id' | 'date'>) => void
  saveProduct: (p: Omit<Product, 'id'> & { id?: string }) => Product
  addCategory: (name: string) => boolean
  saveInvoice: (inv: Omit<Invoice, 'id' | 'number' | 'date'> & { id?: string }) => Invoice
  deleteInvoice: (id: string) => void
  setEditingInvoice: (id: string | null) => void
  customerBalance: (customerId: string) => number
  exportBackup: () => BackupFile
  importBackup: (data: BackupFile) => void
}

const StoreContext = React.createContext<StoreValue | null>(null)

const stockDelta = (inv: Pick<Invoice, 'type' | 'items'>, sign: 1 | -1) => {
  const map = new Map<string, number>()
  if (inv.type === 'order') return map
  const dir = inv.type === 'sale' ? -1 : 1
  for (const it of inv.items) {
    map.set(it.productId, (map.get(it.productId) ?? 0) + dir * sign * it.quantity)
  }
  return map
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<string | null>(null)
  const [products, setProducts] = React.useState<Product[]>([])
  const [customers, setCustomers] = React.useState<Customer[]>([])
  const [suppliers, setSuppliers] = React.useState<Supplier[]>([])
  const [supplierEntries, setSupplierEntries] = React.useState<SupplierEntry[]>([])
  const [categories, setCategories] = React.useState<string[]>([])
  const [invoices, setInvoices] = React.useState<Invoice[]>([])
  const [entries, setEntries] = React.useState<AccountEntry[]>([])
  const [settings, setSettings] = React.useState(fixtureSettings)
  const [loaded, setLoaded] = React.useState(false)
  // Applied while rendering so every child already formats amounts with the right setting
  setCurrencyVisible(settings.showCurrency !== false)
  const [editingInvoiceId, setEditingInvoice] = React.useState<string | null>(null)

  // Load after mount: browser storage does not exist during server rendering.
  React.useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        let raw = readLocal()
        // WebView data wiped but the private file survived: restore from it.
        if (!raw) raw = await readMirror()
        let next = fixtureSettings
        if (!raw && import.meta.env.VITE_PREVIEW) {
          // The shared preview page opens with example data so every screen can be explored.
          setProducts(fixtureProducts)
          setCustomers(fixtureCustomers)
          setInvoices(fixtureInvoices)
          setEntries(fixtureEntries)
        }
        if (raw) {
          const data = JSON.parse(raw)
          if (cancelled) return
          setProducts(data.products ?? [])
          setCustomers(data.customers ?? [])
          setSuppliers(data.suppliers ?? [])
          setSupplierEntries(data.supplierEntries ?? [])
          setCategories(data.categories ?? [])
          setInvoices(data.invoices ?? [])
          setEntries(data.entries ?? [])
          next = { ...fixtureSettings, ...data.settings, printer: { ...fixtureSettings.printer, ...data.settings?.printer } }
        }
        // First run (or a build that never saved the choice): follow the device's dark/light setting.
        if (typeof (next as { dark?: unknown }).dark !== 'boolean' || !raw) {
          next = { ...next, dark: window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false }
        }
        // Migration from the plain-text PIN of older builds, and first run (factory PIN).
        const legacy = (next as unknown as { pin?: string }).pin
        if (legacy) {
          const { pin: _drop, ...rest } = next as unknown as { pin: string } & typeof next
          void _drop
          next = { ...rest, ...(await makePinRecord(legacy)), pinIsDefault: legacy === DEMO_PIN }
        } else if (!next.pinHash) {
          next = { ...next, ...(await makePinRecord(DEMO_PIN)), pinIsDefault: true }
        }
        if (cancelled) return
        setSettings(next)
        setLoaded(true)
      } catch {
        // Leave `loaded` false so unreadable data is never overwritten.
        window.alert('تعذرت قراءة البيانات المحفوظة. لا تدخل بيانات جديدة.')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const snapshotRef = React.useRef('')
  React.useEffect(() => {
    if (!loaded) return
    const json = JSON.stringify({ products, customers, suppliers, supplierEntries, categories, invoices, entries, settings })
    snapshotRef.current = json
    try {
      writeLocal(json)
    } catch {
      window.alert('خطأ: لم يتم حفظ البيانات!')
    }
    // Second copy in a private file (Android app), debounced so rapid edits write once.
    const t = window.setTimeout(() => void writeMirror(json).catch(() => {}), 600)
    return () => window.clearTimeout(t)
  }, [loaded, products, customers, suppliers, supplierEntries, categories, invoices, entries, settings])

  // Automatic daily backup copy, once data is loaded.
  const autoBackup = settings.autoBackup
  React.useEffect(() => {
    if (!loaded || !autoBackup) return
    void writeDailyBackup(portableFromSnapshot(snapshotRef.current))
      .then((wrote) => {
        if (wrote) setSettings((s) => ({ ...s, lastBackup: new Date().toISOString() }))
      })
      .catch(() => {})
  }, [loaded, autoBackup])

  // Back button and status bar on the phone.
  const darkListener = React.useRef<((dark: boolean) => void) | null>(null)
  React.useEffect(() => {
    void initNative((cb) => {
      darkListener.current = cb
      cb(document.documentElement.classList.contains('dark'))
    })
  }, [])

  React.useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.dark)
    darkListener.current?.(settings.dark)
  }, [settings.dark])

  const applyStock = React.useCallback((delta: Map<string, number>) => {
    if (delta.size === 0) return
    setProducts((ps) =>
      ps.map((p) => (delta.has(p.id) ? { ...p, quantity: p.quantity + (delta.get(p.id) ?? 0) } : p)),
    )
  }, [])

  const value = React.useMemo<StoreValue>(() => {
    const customerBalance = (customerId: string) => {
      const c = customers.find((x) => x.id === customerId)
      if (!c) return 0
      const fromInvoices = invoices
        .filter((i) => i.type === 'sale' && i.customerId === customerId)
        .reduce((s, i) => s + invoiceRemaining(i), 0)
      const fromEntries = entries
        .filter((e) => e.customerId === customerId)
        .reduce((s, e) => s + (e.kind === 'debt' ? e.amount : -e.amount), 0)
      return c.openingBalance + fromInvoices + fromEntries
    }

    return {
      user,
      products,
      customers,
      suppliers,
      supplierEntries,
      categories,
      invoices,
      entries,
      settings,
      editingInvoiceId,
      loaded,
      login: async (name, pin) => {
        if (!(await checkPin(pin, settings))) return false
        setUser(name.trim())
        setSettings((s) => ({ ...s, lastUser: name.trim() }))
        return true
      },
      loginWithFingerprint: () => {
        if (!settings.lastUser) return false
        setUser(settings.lastUser)
        return true
      },
      verifyPin: (pin) => checkPin(pin, settings),
      changePin: async (current, next) => {
        if (!(await checkPin(current, settings))) return false
        const rec = await makePinRecord(next)
        setSettings((s) => ({ ...s, ...rec, pinIsDefault: false }))
        return true
      },
      logout: () => {
        // A copy of everything is kept on the device at every sign-out (when automatic copies are on).
        if (autoBackup && snapshotRef.current) {
          void saveBackup('logout', portableFromSnapshot(snapshotRef.current))
            .then(() => setSettings((s) => ({ ...s, lastBackup: new Date().toISOString() })))
            .catch(() => {})
        }
        setUser(null)
      },
      toggleDark: () => setSettings((s) => ({ ...s, dark: !s.dark })),
      updateSettings: (patch) => setSettings((s) => ({ ...s, ...patch })),
      addCustomer: (c) => {
        const created: Customer = { ...c, id: uid(), createdAt: new Date().toISOString() }
        setCustomers((cs) => [created, ...cs])
        return created
      },
      addSupplierEntry: (e) => setSupplierEntries((es) => [{ ...e, id: uid(), date: new Date().toISOString() }, ...es]),
      supplierBalance: (supplierId) => {
        const sup = suppliers.find((x) => x.id === supplierId)
        if (!sup) return 0
        const fromInvoices = invoices.filter((i) => i.type === 'purchase' && i.partyName === sup.name).reduce((s, i) => s + invoiceRemaining(i), 0)
        const manual = supplierEntries.filter((e) => e.supplierId === supplierId).reduce((s, e) => s + (e.kind === 'debt' ? e.amount : -e.amount), 0)
        return fromInvoices + manual
      },
      addSupplier: (s) => {
        const created: Supplier = { ...s, id: uid(), createdAt: new Date().toISOString() }
        setSuppliers((ss) => [created, ...ss])
        return created
      },
      updateSupplier: (id, patch) => {
        // Purchase invoices refer to a supplier by name, so a rename must follow them.
        const old = suppliers.find((x) => x.id === id)
        if (old && patch.name && patch.name !== old.name) setInvoices((is) => is.map((i) => (i.type === 'purchase' && i.partyName === old.name ? { ...i, partyName: patch.name } : i)))
        setSuppliers((ss) => ss.map((x) => (x.id === id ? { ...x, ...patch } : x)))
      },
      updateCustomer: (id, patch) => setCustomers((cs) => cs.map((c) => (c.id === id ? { ...c, ...patch } : c))),
      addEntry: (e) => setEntries((es) => [{ ...e, id: uid(), date: new Date().toISOString() }, ...es]),
      saveProduct: (p) => {
        const saved: Product = { ...p, id: p.id ?? uid() }
        if (p.id) setProducts((ps) => ps.map((x) => (x.id === p.id ? { ...x, ...p, id: x.id } : x)))
        else setProducts((ps) => [saved, ...ps])
        return saved
      },
      addCategory: (name) => {
        const n = name.trim()
        if (!n || categories.includes(n)) return false
        setCategories((cs) => [...cs, n])
        return true
      },
      saveInvoice: (inv) => {
        const existing = inv.id ? invoices.find((i) => i.id === inv.id) : undefined
        if (existing) applyStock(stockDelta(existing, -1))
        const saved: Invoice = existing
          ? { ...existing, ...inv, id: existing.id }
          : {
              ...inv,
              id: uid(),
              number: Math.max(1000, ...invoices.map((i) => i.number)) + 1,
              date: new Date().toISOString(),
            }
        applyStock(stockDelta(saved, 1))
        setInvoices((is) => (existing ? is.map((i) => (i.id === saved.id ? saved : i)) : [saved, ...is]))
        return saved
      },
      deleteInvoice: (id) => {
        const existing = invoices.find((i) => i.id === id)
        if (existing) applyStock(stockDelta(existing, -1))
        setInvoices((is) => is.filter((i) => i.id !== id))
      },
      setEditingInvoice,
      customerBalance,
      exportBackup: () => {
        const { pinHash: _h, pinSalt: _s, pinIsDefault: _d, ...rest } = settings
        void _h
        void _s
        void _d
        return {
          app: 'daftar-almabiat',
          version: 1,
          createdAt: new Date().toISOString(),
          products,
          customers,
          suppliers,
          supplierEntries,
          categories,
          invoices,
          entries,
          settings: rest,
        }
      },
      importBackup: (data) => {
        setProducts(data.products)
        setCustomers(data.customers)
        setSuppliers(data.suppliers ?? [])
        setSupplierEntries(data.supplierEntries ?? [])
        setCategories(data.categories ?? [])
        setInvoices(data.invoices)
        setEntries(data.entries)
        setSettings((s) => ({ ...s, ...data.settings }))
      },
    }
  }, [user, loaded, products, customers, suppliers, supplierEntries, categories, invoices, entries, settings, editingInvoiceId, applyStock, autoBackup])

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore() {
  const ctx = React.useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used inside StoreProvider')
  return ctx
}
