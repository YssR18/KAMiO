/** Printing: Bluetooth thermal printer in the Android app, browser print dialog elsewhere. */
import { drawReceipt, encodeBitmap, paperDots, toBitmap } from './escpos'
import { isNative, sleep } from './native'
import { type ReceiptLine, receiptHtml } from './receipt'
import type { PrinterSettings } from './types'

export interface FoundPrinter {
  name: string
  address: string
}

export type PrintResult = { ok: true } | { ok: false; reason: 'no-printer' | 'bluetooth-off' | 'blocked' | 'failed'; message: string }

async function serial() {
  const { BluetoothSerial } = await import('@e-is/capacitor-bluetooth-serial')
  return BluetoothSerial
}

/** Looks for nearby Bluetooth devices (the printer must be switched on, ideally already paired in Android settings). */
export async function findPrinters(): Promise<FoundPrinter[]> {
  const bt = await serial()
  const state = await bt.isEnabled()
  if (!state.enabled) await bt.enable()
  const { devices } = await bt.scan()
  const seen = new Map<string, FoundPrinter>()
  for (const d of devices) if (d.address) seen.set(d.address, { name: d.name || d.address, address: d.address })
  return [...seen.values()]
}

async function sendToPrinter(address: string, bytes: number[]) {
  const bt = await serial()
  const state = await bt.isEnabled()
  if (!state.enabled) await bt.enable()
  try {
    await bt.connect({ address })
  } catch {
    await bt.connectInsecure({ address })
  }
  try {
    const CHUNK = 512
    for (let i = 0; i < bytes.length; i += CHUNK) {
      await bt.write({ address, value: bytes.slice(i, i + CHUNK) })
      await sleep(25)
    }
    await sleep(600) // let the printer drain its buffer before the link closes
  } finally {
    await bt.disconnect({ address }).catch(() => {})
  }
}

function printViaBrowser(lines: ReceiptLine[], printer: PrinterSettings): PrintResult {
  const w = window.open('', '_blank', 'width=420,height=640')
  if (!w) return { ok: false, reason: 'blocked', message: 'تعذر فتح نافذة الطباعة' }
  w.document.write(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>طباعة</title>
<style>
  @page { size: ${printer.paperWidth}mm auto; margin: 3mm; }
  body { font-family: Tahoma, sans-serif; width: ${Number(printer.paperWidth) - 6}mm; margin: 0 auto; font-size: 12px; color: #000; }
  h1 { font-size: 16px; text-align: center; margin: 4px 0; }
  .c { text-align: center; } table { width: 100%; border-collapse: collapse; }
  td { padding: 2px 0; text-align: right; } td + td { text-align: left; } .b td { font-weight: bold; }
  hr { border: 0; border-top: 1px dashed #000; }
</style></head><body>${receiptHtml(lines)}
<script>window.onload=function(){window.print();setTimeout(function(){window.close()},300)}</script></body></html>`)
  w.document.close()
  return { ok: true }
}

export async function printLines(lines: ReceiptLine[], printer: PrinterSettings): Promise<PrintResult> {
  if (!isNative()) return printViaBrowser(lines, printer)
  if (!printer.address) return { ok: false, reason: 'no-printer', message: 'اختر الطابعة من الإعدادات أولاً' }
  try {
    const { rgba, width, height } = await drawReceipt(lines, paperDots(printer.paperWidth))
    const bytes = encodeBitmap(toBitmap(rgba, width, height), height)
    await sendToPrinter(printer.address, bytes)
    return { ok: true }
  } catch (e) {
    const text = String((e as { message?: string })?.message ?? e)
    if (/disabled|not enabled|off/i.test(text)) return { ok: false, reason: 'bluetooth-off', message: 'شغّل البلوتوث ثم أعد المحاولة' }
    return { ok: false, reason: 'failed', message: 'تعذرت الطباعة، تأكد أن الطابعة مفتوحة وقريبة' }
  }
}
