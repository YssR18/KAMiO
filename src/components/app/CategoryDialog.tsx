import * as React from 'react'
import { Save } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useStore } from '@/lib/store'

/** Adds a product category; categories are then offered when editing a product. */
export function CategoryDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        {/* mounted only while open so the field starts empty each time */}
        <CategoryForm onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  )
}

function CategoryForm({ onClose }: { onClose: () => void }) {
  const { categories, products, addCategory } = useStore()
  const [name, setName] = React.useState('')
  const existing = [...new Set([...categories, ...products.map((p) => p.category?.trim()).filter((c): c is string => !!c)])]
  const clash = existing.includes(name.trim())
  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-xl">إضافة تصنيف</DialogTitle>
        <DialogDescription>مثال: مشروبات، منظفات، مواد غذائية</DialogDescription>
      </DialogHeader>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim() || clash) return
          addCategory(name)
          toast.success(`تمت إضافة التصنيف ${name.trim()}`)
          onClose()
        }}
      >
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="اسم التصنيف" className="h-12 text-base" aria-label="اسم التصنيف" autoFocus />
        {clash && <p className="text-sm font-medium text-danger">هذا التصنيف موجود</p>}
        {existing.length > 0 && (
          <p className="flex flex-wrap gap-1.5 text-xs">
            {existing.map((c) => (
              <span key={c} className="rounded-full bg-muted px-2.5 py-1 font-semibold">{c}</span>
            ))}
          </p>
        )}
        <Button type="submit" disabled={!name.trim() || clash} className="h-12 text-base font-bold">
          <Save className="size-5" /> حفظ
        </Button>
      </form>
    </>
  )
}
