import * as React from 'react'
import { createFileRoute, useNavigate, useRouter } from '@tanstack/react-router'
import { Ban, Check, Save } from 'lucide-react'
import { toast } from 'sonner'

import { Screen, ScreenHeader } from '@/components/app/Screen'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useStore } from '@/lib/store'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/customers_/new')({
  component: NewCustomerScreen,
})

function NewCustomerScreen() {
  const { addCustomer } = useStore()
  const navigate = useNavigate()
  const router = useRouter()
  const [name, setName] = React.useState('')
  const [phone, setPhone] = React.useState('')
  const [address, setAddress] = React.useState('')
  const [canBorrow, setCanBorrow] = React.useState(true)
  const [limit, setLimit] = React.useState('')
  const [opening, setOpening] = React.useState('')
  const [touched, setTouched] = React.useState(false)

  const save = (e: React.FormEvent) => {
    e.preventDefault()
    setTouched(true)
    if (!name.trim()) return
    const c = addCustomer({
      name: name.trim(),
      phone: phone.trim(),
      address: address.trim(),
      canBorrow,
      creditLimit: canBorrow && Number(limit) > 0 ? Number(limit) : undefined,
      openingBalance: Number(opening) || 0,
    })
    toast.success(`تم حفظ العميل ${c.name}`)
    // go back to the list that opened this page, so the add form never stays in the history
    if (router.history.canGoBack()) router.history.back()
    else void navigate({ to: '/customers', replace: true })
  }

  return (
    <Screen>
      <ScreenHeader title="إضافة عميل" back="/customers" />
      <form onSubmit={save} className="flex flex-1 flex-col gap-5 p-4" noValidate>
        <Field label="اسم العميل" id="name">
          <Input id="name" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={touched && !name.trim()} className="h-14 text-lg" />
          {touched && !name.trim() && <p className="text-sm font-medium text-danger">الاسم مطلوب</p>}
        </Field>
        <Field label="رقم الهاتف" id="phone">
          <Input id="phone" type="tel" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} className="h-14 text-end text-lg" />
        </Field>
        <Field label="العنوان" id="address">
          <Input id="address" value={address} onChange={(e) => setAddress(e.target.value)} className="h-14 text-lg" />
        </Field>

        <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="الاستدانة">
          <button
            type="button"
            role="radio"
            aria-checked={canBorrow}
            onClick={() => setCanBorrow(true)}
            className={cn('flex h-16 items-center justify-center gap-2 rounded-2xl border-2 text-base font-bold', canBorrow ? 'border-success bg-success-soft text-success' : 'text-muted-foreground')}
          >
            <Check className="size-5" /> مسموح له بالاستدانة
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={!canBorrow}
            onClick={() => setCanBorrow(false)}
            className={cn('flex h-16 items-center justify-center gap-2 rounded-2xl border-2 text-base font-bold', !canBorrow ? 'border-danger bg-danger-soft text-danger' : 'text-muted-foreground')}
          >
            <Ban className="size-5" /> ممنوع من الاستدانة
          </button>
        </div>

        {canBorrow && (
          <Field label="الحد الأقصى للاستدانة (اختياري)" id="limit">
            <Input id="limit" inputMode="decimal" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="بدون حد" className="num h-14 text-lg" />
          </Field>
        )}
        <Field label="الرصيد الافتتاحي" id="opening">
          <Input id="opening" inputMode="decimal" value={opening} onChange={(e) => setOpening(e.target.value)} placeholder="0" className="num h-14 text-lg" />
          <p className="text-sm text-muted-foreground">الدين السابق على العميل قبل استعمال التطبيق</p>
        </Field>

        <div className="mt-auto pt-4">
          <Button type="submit" className="h-14 w-full text-lg font-bold">
            <Save className="size-5" /> حفظ
          </Button>
        </div>
      </form>
    </Screen>
  )
}

function Field({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} className="text-base">{label}</Label>
      {children}
    </div>
  )
}
