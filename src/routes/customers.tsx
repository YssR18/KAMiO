import * as React from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { MapPin, Phone, Search, UserPlus, Users } from 'lucide-react'

import { EmptyState, Pill, Screen, ScreenHeader } from '@/components/app/Screen'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { debtTone, formatMoney } from '@/lib/format'
import { useStore } from '@/lib/store'

export const Route = createFileRoute('/customers')({
  component: CustomersScreen,
})

function CustomersScreen() {
  const { customers, customerBalance } = useStore()
  const [q, setQ] = React.useState('')
  const list = customers.filter((c) => !q.trim() || c.name.includes(q.trim()) || c.phone.replace(/\s/g, '').includes(q.replace(/\s/g, '')))

  return (
    <Screen>
      <ScreenHeader title="العملاء" />
      <div className="flex flex-col gap-3 p-4">
        <Button asChild className="h-14 text-lg font-bold">
          <Link to="/customers/new">
            <UserPlus className="size-5" /> إضافة عميل
          </Link>
        </Button>
        <div className="relative">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="بحث بالاسم أو الهاتف" className="h-12 ps-10 text-base" aria-label="بحث عن عميل" />
        </div>

        {list.length === 0 && <EmptyState icon={<Users />} title="لا يوجد عملاء" hint="أضف أول عميل من الزر بالأعلى" />}

        <ul className="flex flex-col gap-3">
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
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-lg font-bold">{c.name}</p>
                    <Pill tone={t.tone}>{t.label}</Pill>
                  </div>
                  <div className="mt-2 flex flex-col gap-1 text-sm text-muted-foreground">
                    {c.phone && (
                      <span className="flex items-center gap-1.5">
                        <Phone className="size-4" /> <span dir="ltr">{c.phone}</span>
                      </span>
                    )}
                    {c.address && (
                      <span className="flex items-center gap-1.5">
                        <MapPin className="size-4" /> {c.address}
                      </span>
                    )}
                  </div>
                  <div className="mt-3 flex items-end justify-between border-t pt-3">
                    <span className="text-sm text-muted-foreground">الدين</span>
                    <span className={`num text-xl font-extrabold ${b > 0 ? 'text-danger' : 'text-success'}`}>{formatMoney(b)}</span>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    </Screen>
  )
}
