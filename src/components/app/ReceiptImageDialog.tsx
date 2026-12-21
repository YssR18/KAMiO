import * as React from 'react'
import { Download, Loader2, Printer, Share2 } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { type ReceiptLine } from '@/lib/receipt'
import { receiptImage, saveReceiptImage } from '@/lib/receiptImage'
import { printLines } from '@/lib/printer'
import { reportPrint, shareLinesImage } from '@/lib/share'
import { useStore } from '@/lib/store'

/** Shows a voucher / receipt as a picture inside the app, with send (as a picture), save-to-device and print buttons. */
export function ReceiptImageDialog({ lines, title, onClose }: { lines: ReceiptLine[] | null; title: string; onClose: () => void }) {
  return (
    <Dialog open={lines !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] max-w-sm overflow-y-auto">
        {/* mounted only while a receipt is shown, so every opening draws a fresh picture */}
        {lines && <Body lines={lines} title={title} />}
      </DialogContent>
    </Dialog>
  )
}

function Body({ lines, title }: { lines: ReceiptLine[]; title: string }) {
  const { settings } = useStore()
  const [src, setSrc] = React.useState<string | null>(null)
  const [failed, setFailed] = React.useState(false)

  React.useEffect(() => {
    let cancelled = false
    receiptImage(lines, settings.printer).then(
      (url) => !cancelled && setSrc(url),
      () => !cancelled && setFailed(true),
    )
    return () => {
      cancelled = true
    }
  }, [lines, settings.printer])

  const save = async () => {
    if (!src) return
    try {
      toast.success(await saveReceiptImage(src, 'sanad'))
    } catch (e) {
      if (!/cancel/i.test(String((e as { message?: string })?.message ?? e))) toast.error('تعذر حفظ الصورة')
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-xl">{title}</DialogTitle>
        <DialogDescription>صورة السند</DialogDescription>
      </DialogHeader>
      <div className="flex min-h-40 items-center justify-center rounded-xl bg-muted p-3">
        {src ? (
          <img src={src} alt={title} className="w-full max-w-80 rounded-md border bg-white shadow-sm" />
        ) : failed ? (
          <p className="text-sm font-medium text-danger">تعذر إنشاء الصورة</p>
        ) : (
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        )}
      </div>
      <div className="grid gap-2">
        <Button className="h-12 bg-success text-base text-white hover:bg-success/90" disabled={!src} onClick={() => void shareLinesImage(lines, settings.printer, title, 'sanad')}>
          <Share2 className="size-5" /> إرسال كصورة
        </Button>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" className="h-12 text-base" disabled={!src} onClick={() => void save()}>
            <Download className="size-5" /> حفظ في الجهاز
          </Button>
          <Button variant="outline" className="h-12 text-base" onClick={() => void reportPrint(printLines(lines, settings.printer))}>
            <Printer className="size-5" /> طباعة
          </Button>
        </div>
      </div>
    </>
  )
}
