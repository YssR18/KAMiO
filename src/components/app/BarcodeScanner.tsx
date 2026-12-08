import * as React from 'react'
import { CameraOff, ScanLine } from 'lucide-react'
import type { DecodeHintType as HintType } from '@zxing/library'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'

/** Barcode formats a shop normally needs. */
const FORMATS = ['EAN_13', 'EAN_8', 'UPC_A', 'UPC_E', 'CODE_128', 'CODE_39', 'ITF', 'QR_CODE'] as const

/**
 * Camera overlay that reads a barcode. Decoding is done in the app itself (ZXing), so it works offline
 * and in the Android WebView, which has no built-in BarcodeDetector. Manual entry is always offered.
 */
export function BarcodeScanner({
  open,
  onOpenChange,
  onDetected,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onDetected: (code: string) => void
}) {
  const videoRef = React.useRef<HTMLVideoElement>(null)
  const [status, setStatus] = React.useState<'starting' | 'scanning' | 'unavailable'>('starting')
  const [manual, setManual] = React.useState('')
  const detectedRef = React.useRef(onDetected)
  React.useEffect(() => {
    detectedRef.current = onDetected
  })

  React.useEffect(() => {
    if (!open) return
    let stop: (() => void) | undefined
    let cancelled = false
    setStatus('starting')
    setManual('')

    const start = async () => {
      try {
        const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([
          import('@zxing/browser'),
          import('@zxing/library'),
        ])
        if (cancelled || !videoRef.current) return
        const hints = new Map<HintType, unknown>([
          [DecodeHintType.POSSIBLE_FORMATS, FORMATS.map((f) => BarcodeFormat[f])],
          [DecodeHintType.TRY_HARDER, true],
        ])
        const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 120 })
        const controls = await reader.decodeFromConstraints(
          { video: { facingMode: { ideal: 'environment' } }, audio: false },
          videoRef.current,
          (result, _err, ctrl) => {
            if (!result || cancelled) return
            cancelled = true
            ctrl.stop()
            navigator.vibrate?.(80)
            detectedRef.current(result.getText())
          },
        )
        if (cancelled) {
          controls.stop()
          return
        }
        stop = () => controls.stop()
        setStatus('scanning')
      } catch {
        if (!cancelled) setStatus('unavailable')
      }
    }
    void start()
    return () => {
      cancelled = true
      stop?.()
    }
  }, [open])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm gap-4">
        <DialogHeader>
          <DialogTitle className="text-xl">قراءة الكودبار</DialogTitle>
          <DialogDescription>وجّه الكاميرا نحو الكودبار أو اكتبه يدوياً</DialogDescription>
        </DialogHeader>
        <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-black">
          <video ref={videoRef} className="size-full object-cover" playsInline muted />
          {status === 'scanning' && (
            <div className="pointer-events-none absolute inset-x-8 top-6 h-[calc(100%-3rem)] rounded-lg border-2 border-white/80">
              <div className="scan-line h-0.5 w-full bg-danger shadow-[0_0_8px] shadow-danger" />
            </div>
          )}
          {status !== 'scanning' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white/80">
              {status === 'starting' ? <ScanLine className="size-10 animate-pulse" /> : <CameraOff className="size-10" />}
              <span className="text-sm">{status === 'starting' ? 'جارٍ تشغيل الكاميرا…' : 'الكاميرا غير متاحة'}</span>
            </div>
          )}
        </div>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (manual.trim()) onDetected(manual.trim())
          }}
        >
          <Input
            inputMode="numeric"
            dir="ltr"
            value={manual}
            onChange={(e) => setManual(e.target.value)}
            placeholder="رقم الكودبار"
            className="h-12 text-lg"
          />
          <Button type="submit" className="h-12 px-5 text-base">بحث</Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
