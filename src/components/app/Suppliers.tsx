import * as React from 'react'
import { Link } from '@tanstack/react-router'
import { Phone, MapPin, Truck } from 'lucide-react'
import { toast } from 'sonner'

import { EmptyState } from '@/components/app/Screen'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { formatMoney } from '@/lib/format'
import { useStore } from '@/lib/store'
import type { Supplier } from '@/lib/types'

export function SupplierList({ query }: { query: string }) {
  const { suppliers, supplierBalance } = useStore()
  const q = query.trim()
  const list = suppliers.filter((s) => !q || s.name.includes(q) || s.phone.includes(q))
  if (list.length === 0) return <EmptyState icon={<Truck />} title="لا يوجد موردون" hint="أضف مورداً من زر + بالأعلى" />
  return (
    <ul className="flex flex-col gap-3">
      {list.map((s) => {
        const o = supplierBalance(s.id)
        return (
          <li key={s.id}>
            <Link to="/suppliers/$supplierId" params={{ supplierId: s.id }} className="block w-full rounded-2xl border-2 bg-card p-4 text-start transition-colors hover:border-foreground/30">
              <div className="flex items-center justify-between gap-2">
                <p className="text-lg font-bold">{s.name}</p>
                <span className={`num text-xl font-extrabold ${o > 0 ? 'text-danger' : 'text-success'}`}>{formatMoney(Math.abs(o))}</span>
              </div>
              {(s.phone || s.address) && (
                <div className="mt-2 grid grid-cols-2 gap-2 text-sm text-muted-foreground">
                  <span className="flex min-w-0 items-center gap-1.5 rounded-xl border px-2.5 py-2">
                    <Phone className="size-4 shrink-0" /> <span dir="ltr" className="num truncate">{s.phone || '—'}</span>
                  </span>
                  <span className="flex min-w-0 items-center gap-1.5 rounded-xl border px-2.5 py-2">
                    <MapPin className="size-4 shrink-0" /> <span className="truncate">{s.address || '—'}</span>
                  </span>
                </div>
              )}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

/** Add (value = 'new') or edit a supplier. */
export function SupplierDialog({ value, onClose }: { value: Supplier | 'new' | null; onClose: () => void }) {
  const { addSupplier, updateSupplier, suppliers, supplierBalance } = useStore()
  const isNew = value === 'new'
  const [name, setName] = React.useState('')
  const [phone, setPhone] = React.useState('')
  const [address, setAddress] = React.useState('')
  React.useEffect(() => {
    if (value === null) return
    setName(value === 'new' ? '' : value.name)
    setPhone(value === 'new' ? '' : value.phone)
    setAddress(value === 'new' ? '' : value.address)
  }, [value])

  const editId = value !== null && value !== 'new' ? value.id : null
  const clash = value !== null && suppliers.some((s) => s.name === name.trim() && s.id !== editId)

  return (
    <Dialog open={value !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-xl">{isNew ? 'إضافة مورد' : 'تعديل المورد'}</DialogTitle>
          <DialogDescription>
            {isNew || value === null ? 'أدخل معلومات المورد' : <>المتبقي له عليك: <span className="num font-bold">{formatMoney(supplierBalance(value.id))}</span></>}
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (!name.trim() || clash) return
            const data = { name: name.trim(), phone: phone.trim(), address: address.trim() }
            if (isNew) addSupplier(data)
            else if (value) updateSupplier(value.id, data)
            toast.success(isNew ? 'تمت إضافة المورد' : 'تم حفظ التعديل')
            onClose()
          }}
        >
          <Label htmlFor="s-name">الاسم</Label>
          <Input id="s-name" value={name} onChange={(e) => setName(e.target.value)} className="h-12 text-base" aria-invalid={clash} />
          {clash && <p className="text-sm font-medium text-danger">يوجد مورد بهذا الاسم</p>}
          <Label htmlFor="s-phone">الهاتف</Label>
          <Input id="s-phone" type="tel" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} className="h-12 text-end text-base" />
          <Label htmlFor="s-address">العنوان</Label>
          <Input id="s-address" value={address} onChange={(e) => setAddress(e.target.value)} className="h-12 text-base" />
          <Button type="submit" disabled={!name.trim() || clash} className="h-12 text-base font-bold">حفظ</Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
