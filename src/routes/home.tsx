import * as React from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { Eye, EyeOff, FileText, Moon, Package, Settings, ShoppingCart, Sun, Users } from 'lucide-react'

import { AppIcon, Screen } from '@/components/app/Screen'
import { Button } from '@/components/ui/button'
import { formatMoney, invoiceRemaining, invoiceTotal } from '@/lib/format'
import { useStore } from '@/lib/store'

export const Route = createFileRoute('/home')({
  component: HomeScreen,
})

const sections = [
  { to: '/sale', title: 'البيع', hint: 'فاتورة بيع جديدة', icon: ShoppingCart },
  { to: '/customers', title: 'العملاء', hint: 'الحسابات والديون', icon: Users },
  { to: '/invoices', title: 'الفواتير', hint: 'مبيعات · مشتريات · طلبات', icon: FileText },
  { to: '/products', title: 'المنتجات', hint: 'الأسعار والمخزون', icon: Package },
] as const

function HomeScreen() {
  const { user, settings, toggleDark, logout, invoices, customers, customerBalance, products } = useStore()

  const [showSales, setShowSales] = React.useState(false)
  const today = new Date().toDateString()
  const todaySales = invoices
    .filter((i) => i.type === 'sale' && new Date(i.date).toDateString() === today)
    .reduce((s, i) => s + invoiceTotal(i), 0)
  const unpaidCount = invoices.filter((i) => i.type === 'sale' && invoiceRemaining(i) > 0).length
  const totalDebt = customers.reduce((s, c) => s + Math.max(0, customerBalance(c.id)), 0)
  const lowStock = products.filter((p) => p.quantity <= 5).length

  return (
    <Screen>
      <header className="flex items-center gap-3 px-4 pt-5 pb-3">
        <AppIcon className="size-12" />
        <div className="flex-1">
          <p className="text-sm text-muted-foreground">مرحباً</p>
          <p className="text-xl font-bold leading-tight">{user ?? 'المستخدم'}</p>
        </div>
        <Button variant="outline" size="icon-lg" onClick={toggleDark} aria-label={settings.dark ? 'الوضع الفاتح' : 'الوضع الداكن'} className="rounded-xl">
          {settings.dark ? <Sun className="size-5" /> : <Moon className="size-5" />}
        </Button>
        <Button variant="outline" size="icon-lg" asChild className="rounded-xl">
          <Link to="/settings" aria-label="الإعدادات">
            <Settings className="size-5" />
          </Link>
        </Button>
      </header>

      <section className="mx-4 mt-2 grid grid-cols-2 gap-3" aria-label="ملخص اليوم">
        <div className="col-span-2 rounded-2xl bg-primary p-4 text-primary-foreground">
          <div className="flex items-center justify-between">
            <p className="text-sm opacity-80">مبيعات اليوم</p>
            <button
              type="button"
              onClick={() => setShowSales((v) => !v)}
              aria-label={showSales ? 'إخفاء مبيعات اليوم' : 'إظهار مبيعات اليوم'}
              aria-pressed={showSales}
              className="flex size-9 items-center justify-center rounded-full hover:bg-primary-foreground/15 focus-visible:ring-2 focus-visible:ring-primary-foreground"
            >
              {showSales ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
            </button>
          </div>
          <p className="num text-3xl font-extrabold">{showSales ? formatMoney(todaySales) : '••••••'}</p>
        </div>
        <div className="rounded-2xl border bg-card p-3">
          <p className="text-sm text-muted-foreground">ديون العملاء</p>
          <p className="num text-lg font-bold text-danger">{formatMoney(totalDebt)}</p>
        </div>
        <div className="rounded-2xl border bg-card p-3">
          <p className="text-sm text-muted-foreground">فواتير غير خالصة</p>
          <p className="num text-lg font-bold text-warning">{unpaidCount}</p>
        </div>
      </section>

      <nav className="grid flex-1 grid-cols-2 content-start gap-3 p-4" aria-label="الأقسام">
        {sections.map(({ to, title, hint, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="group flex aspect-square flex-col justify-between rounded-3xl border-2 bg-card p-4 transition-colors hover:border-foreground/40 focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.98] motion-reduce:transition-none"
          >
            <div className="flex size-14 items-center justify-center rounded-2xl bg-muted">
              <Icon className="size-7" />
            </div>
            <div>
              <p className="text-2xl font-extrabold">{title}</p>
              <p className="text-sm text-muted-foreground">{hint}</p>
            </div>
          </Link>
        ))}
      </nav>

      {lowStock > 0 && (
        <Link to="/products" className="mx-4 mb-3 rounded-xl bg-warning-soft px-4 py-3 text-sm font-semibold text-warning">
          {lowStock} منتجات كميتها منخفضة أو نفدت
        </Link>
      )}

      <div className="px-4 pb-6">
        <Link to="/" onClick={logout} className="btn-logout" aria-label="تسجيل الخروج">
          <span className="btn-logout-sign">
            <svg viewBox="0 0 512 512" aria-hidden="true">
              <path d="M377.9 105.9L500.7 228.7c7.2 7.2 11.3 17.1 11.3 27.3s-4.1 20.1-11.3 27.3L377.9 406.1c-6.4 6.4-15 9.9-24 9.9c-18.7 0-33.9-15.2-33.9-33.9l0-62.1-128 0c-17.7 0-32-14.3-32-32l0-64c0-17.7 14.3-32 32-32l128 0 0-62.1c0-18.7 15.2-33.9 33.9-33.9c9 0 17.6 3.6 24 9.9zM160 96L96 96c-17.7 0-32 14.3-32 32l0 256c0 17.7 14.3 32 32 32l64 0c17.7 0 32 14.3 32 32s-14.3 32-32 32l-64 0c-53 0-96-43-96-96L0 128C0 75 43 32 96 32l64 0c17.7 0 32 14.3 32 32s-14.3 32-32 32z" />
            </svg>
          </span>
          <span className="btn-logout-text" dir="rtl">تسجيل الخروج</span>
        </Link>
      </div>
    </Screen>
  )
}
