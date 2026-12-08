import * as React from 'react'
import { Plus } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useStore } from '@/lib/store'
import type { Customer } from '@/lib/types'
import { cn } from '@/lib/utils'

/** Small overlay to add a customer without leaving the current screen */
export function QuickCustomerDialog({
  open,
  onOpenChange,
  initialName = '',
  onCreated,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialName?: string
  onCreated: (c: Customer) => void
}) {
  const { addCustomer } = useStore()
  const [name, setName] = React.useState(initialName)
  const [phone, setPhone] = React.useState('')
  const [canBorrow, setCanBorrow] = React.useState(true)

  React.useEffect(() => {
    if (open) {
      setName(initialName)
      setPhone('')
      setCanBorrow(true)
    }
  }, [open, initialName])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-xl">عميل جديد</DialogTitle>
          <DialogDescription>يمكنك إكمال بقية المعلومات لاحقاً من قسم العملاء</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (!name.trim()) return
            const c = addCustomer({ name: name.trim(), phone, address: '', canBorrow, openingBalance: 0 })
            toast.success(`تمت إضافة ${c.name}`)
            onCreated(c)
            onOpenChange(false)
          }}
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor="qc-name">اسم العميل</Label>
            <Input id="qc-name" value={name} onChange={(e) => setName(e.target.value)} className="h-12 text-base" autoFocus />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="qc-phone">رقم الهاتف</Label>
            <Input id="qc-phone" type="tel" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} className="h-12 text-end text-base" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setCanBorrow(true)} className={cn('h-12 rounded-xl border-2 font-semibold', canBorrow ? 'border-success bg-success-soft text-success' : 'text-muted-foreground')}>
              مسموح بالاستدانة
            </button>
            <button type="button" onClick={() => setCanBorrow(false)} className={cn('h-12 rounded-xl border-2 font-semibold', !canBorrow ? 'border-danger bg-danger-soft text-danger' : 'text-muted-foreground')}>
              ممنوع من الاستدانة
            </button>
          </div>
          <Button type="submit" disabled={!name.trim()} className="h-12 text-base font-bold">
            <Plus className="size-5" /> حفظ العميل
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
