import * as React from 'react'
import { Phone, MapPin, Pencil, Truck } from 'lucide-react'
import { toast } from 'sonner'

import { EmptyState } from '@/components/app/Screen'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { formatMoney, invoiceRemaining } from '@/lib/format'
import { useStore } from '@/lib/store'
import type { Supplier } from '@/lib/types'

/** What is still owed to a supplier: the unpaid part of the purchase invoices written to that name. */
function useOwed() {
  const { invoices } = useStore()
  return (name: string) => invoices.filter((i) => i.type === 'purchase' && i.partyName === name).reduce((s, i) => s + invoiceRemaining(i), 0)
}

export function SupplierList({ query, onEdit }: { query: string; onEdit: (s: Supplier) => void }) {
  const { suppliers } = useStore()
  const owed = useOwed()
  const q = query.trim()
  const list = suppliers.filter((s) => !q || s.name.includes(q) || s.phone.includes(q))
  if (list.length === 0) return <EmptyState icon={<Truck />} title="لا يوجد موردون" hint="أضف مورداً من زر + بالأعلى" />
  return (
    <ul className="flex flex-col gap-3">
      {list.map((s) => {
        const o = owed(s.name)
        return (
          <li key={s.id}>
            <button onClick={() => onEdit(s)} className="block w-full rounded-2xl border-2 bg-card p-4 text-start transition-colors hover:border-foreground/30">
              <div className="flex items-center justify-between gap-2">
                <p className="text-lg font-bold">{s.name}</p>
                <span className={`num text-xl font-extrabold ${o > 0 ? 'text-danger' : 'text-success'}`}>{formatMoney(o)}</span>
              </div>
              <div className="mt-2 flex flex-col items-start gap-1 text-sm text-muted-foreground">
                {s.phone && <span className="flex items-center gap-1.5"><Phone className="size-4" /> <span dir="ltr">{s.phone}</span></span>}
                {s.address && <span className="flex items-center gap-1.5"><MapPin className="size-4" /> {s.address}</span>}
                <span className="flex items-center gap-1.5 text-xs"><Pencil className="size-3.5" /> اضغط للتعديل</span>
              </div>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** Add (value = 'new') or edit a supplier. */
export function SupplierDialog({ value, onClose }: { value: Supplier | 'new' | null; onClose: () => void }) {
  const { addSupplier, updateSupplier, suppliers } = useStore()
  const owed = useOwed()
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
            {isNew || value === null ? 'أدخل معلومات المورد' : <>المتبقي له عليك: <span className="num font-bold">{formatMoney(owed(value.name))}</span></>}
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
