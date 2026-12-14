import * as React from 'react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

export function EntryDialog({ kind, onClose, onSave, paymentHint = 'مبلغ استلمته من العميل', debtHint = 'مبلغ يُضاف إلى دين العميل' }: { kind: 'payment' | 'debt' | null; onClose: () => void; onSave: (amount: number, note: string) => void; paymentHint?: string; debtHint?: string }) {
  const [amount, setAmount] = React.useState('')
  const [note, setNote] = React.useState('')
  React.useEffect(() => {
    setAmount('')
    setNote('')
  }, [kind])
  const value = Number(amount.replace(',', '.'))

  return (
    <Dialog open={kind !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-xl">{kind === 'payment' ? 'تسديد' : 'إضافة دين'}</DialogTitle>
          <DialogDescription>{kind === 'payment' ? paymentHint : debtHint}</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (value > 0) onSave(value, note.trim())
          }}
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor="amount">المبلغ</Label>
            <Input id="amount" inputMode="decimal" autoFocus value={amount} onChange={(e) => setAmount(e.target.value)} className="num h-14 text-center text-2xl font-bold" />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="note">ملاحظة</Label>
            <Input id="note" value={note} onChange={(e) => setNote(e.target.value)} className="h-12 text-base" />
          </div>
          <Button
            type="submit"
            disabled={!(value > 0)}
            className={cn('h-14 text-lg font-bold text-white', kind === 'payment' ? 'bg-success hover:bg-success/90' : 'bg-danger hover:bg-danger/90')}
          >
            حفظ
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
