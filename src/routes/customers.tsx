import * as React from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { ArrowDownUp, MapPin, Phone, Search, Users } from 'lucide-react'

import { PartyAdd } from '@/components/app/PartyAdd'
import { EmptyState, Pill, Screen, ScreenHeader } from '@/components/app/Screen'
import { SupplierDialog, SupplierList } from '@/components/app/Suppliers'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { debtTone, formatMoney } from '@/lib/format'
import { useStore } from '@/lib/store'
import type { Supplier } from '@/lib/types'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/customers')({
  component: CustomersScreen,
})

type SortId = 'all' | 'most' | 'least' | 'none' | 'paid' | 'late'
const SORTS: { id: SortId; label: string }[] = [
  { id: 'all', label: 'الكل' },
  { id: 'most', label: 'الأكثر دينا' },
  { id: 'least', label: 'الأقل دينا' },
  { id: 'none', label: 'بلا دين' },
  { id: 'paid', label: 'آخر من سدّد' },
  { id: 'late', label: 'المتأخر عن السداد (أكثر من 30 يوما)' },
]

const listState: { q: string; sort: SortId; tab: 'customers' | 'suppliers'; y: number } = { q: '', sort: 'all', tab: 'customers', y: 0 }

function CustomersScreen() {
  const { customers, customerBalance, entries, invoices } = useStore()
  const [q, setQ] = React.useState(listState.q)
  const [sort, setSort] = React.useState<SortId>(listState.sort)
  const [tab, setTab] = React.useState<'customers' | 'suppliers'>(listState.tab)
  // remember the view so coming back from a profile restores it
  React.useEffect(() => { Object.assign(listState, { q, sort, tab }) }, [q, sort, tab])
  React.useLayoutEffect(() => {
    const restore = () => window.scrollTo(0, listState.y)
    restore()
    const t = setTimeout(restore, 60) // after the lists have rendered
    const onScroll = () => { listState.y = window.scrollY }
    const start = setTimeout(() => window.addEventListener('scroll', onScroll, { passive: true }), 120)
    return () => { clearTimeout(t); clearTimeout(start); window.removeEventListener('scroll', onScroll) }
  }, [])
  const [supplierEdit, setSupplierEdit] = React.useState<Supplier | 'new' | null>(null)
  const matches = customers.filter((c) => !q.trim() || c.name.includes(q.trim()) || c.phone.replace(/\s/g, '').includes(q.replace(/\s/g, '')))

  // Last time each customer paid (a payment entry or money paid on a sale invoice) and last activity of any kind
  const lastPaid = new Map<string, string>()
  const lastActive = new Map<string, string>()
  const bump = (m: Map<string, string>, id: string, d: string) => { if (!m.has(id) || d > m.get(id)!) m.set(id, d) }
  for (const e of entries) { bump(lastActive, e.customerId, e.date); if (e.kind === 'payment') bump(lastPaid, e.customerId, e.date) }
  for (const i of invoices) if (i.customerId && i.type === 'sale') { bump(lastActive, i.customerId, i.date); if (i.paid > 0) bump(lastPaid, i.customerId, i.date) }
  const LATE_MS = 30 * 24 * 3600 * 1000
  const isLate = (id: string) => customerBalance(id) > 0 && Date.now() - new Date(lastPaid.get(id) ?? lastActive.get(id) ?? 0).getTime() > LATE_MS

  const list = (() => {
    const bal = (id: string) => customerBalance(id)
    switch (sort) {
      case 'most': return matches.filter((c) => bal(c.id) > 0).sort((a, b) => bal(b.id) - bal(a.id))
      case 'least': return matches.filter((c) => bal(c.id) > 0).sort((a, b) => bal(a.id) - bal(b.id))
      case 'none': return matches.filter((c) => bal(c.id) <= 0)
      case 'paid': return matches.filter((c) => lastPaid.has(c.id)).sort((a, b) => lastPaid.get(b.id)!.localeCompare(lastPaid.get(a.id)!))
      case 'late': return matches.filter((c) => isLate(c.id))
      default: return matches
    }
  })()

  return (
    <Screen>
      <ScreenHeader title="العملاء والموردون" actions={<PartyAdd onAddSupplier={() => { setTab('suppliers'); setSupplierEdit('new') }} />} />
      <div className="flex flex-col gap-3 p-4">
        <div className="grid grid-cols-2 gap-1 rounded-2xl bg-muted p-1" role="tablist">
          {([['customers', 'العملاء'], ['suppliers', 'الموردون']] as const).map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={cn('h-11 rounded-xl text-base font-bold transition-colors', tab === id ? 'bg-background shadow-sm' : 'text-muted-foreground')}>
              {label}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="بحث بالاسم أو الهاتف" className="h-12 ps-10 text-base" aria-label="بحث عن عميل" />
          </div>
          {tab === 'customers' && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant={sort === 'all' ? 'outline' : 'default'} className="size-12 rounded-xl" aria-label="تصنيف العملاء">
                <ArrowDownUp className="size-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuRadioGroup value={sort} onValueChange={(v) => setSort(v as SortId)}>
                {SORTS.map((o) => (
                  <DropdownMenuRadioItem key={o.id} value={o.id}>{o.label}</DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          )}
        </div>

        {tab === 'suppliers' && <SupplierList query={q} />}
        {tab === 'customers' && list.length === 0 && <EmptyState icon={<Users />} title="لا يوجد عملاء" hint={sort === 'all' ? 'أضف أول عميل من الزر بالأعلى' : 'لا يوجد عميل في هذا التصنيف'} />}

        {tab === 'customers' && <ul className="flex flex-col gap-3">
          {list.map((c) => {
            const b = customerBalance(c.id)
            const t = debtTone(c, b)
            return (
              <li key={c.id}>
                <Link
                  to="/customers/$customerId"
                  params={{ customerId: c.id }}
                  className="block rounded-2xl border-2 bg-card p-4 transition-colors hover:border-foreground/30 focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-lg font-bold">{c.name}</p>
                    <span className={`num text-xl font-extrabold ${b > 0 ? 'text-danger' : 'text-success'}`}>{formatMoney(b)}</span>
                  </div>
                  <div className="mt-2 flex flex-col items-start gap-2 text-sm text-muted-foreground">
                    {t.label !== 'عليه دين' && <Pill tone={t.tone}>{t.label}</Pill>}
                    {(c.phone || c.address) && (
                      <div className="grid w-full grid-cols-2 gap-2">
                        <span className="flex min-w-0 items-center gap-1.5 rounded-xl border px-2.5 py-2">
                          <Phone className="size-4 shrink-0" /> <span dir="ltr" className="num truncate">{c.phone || '—'}</span>
                        </span>
                        <span className="flex min-w-0 items-center gap-1.5 rounded-xl border px-2.5 py-2">
                          <MapPin className="size-4 shrink-0" /> <span className="truncate">{c.address || '—'}</span>
                        </span>
                      </div>
                    )}
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>}
      </div>
      <SupplierDialog value={supplierEdit} onClose={() => setSupplierEdit(null)} />
    </Screen>
  )
}
