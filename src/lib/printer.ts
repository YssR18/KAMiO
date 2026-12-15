/** Printing: Bluetooth thermal printer in the Android app, browser print dialog elsewhere. */
import { registerPlugin } from '@capacitor/core'

import { drawReceipt, encodeBitmap, paperDots, toBitmap } from './escpos'
import { isNative, sleep } from './native'
import { type ReceiptLine, receiptHtml } from './receipt'
import type { PrinterSettings } from './types'

export interface FoundPrinter {
  name: string
  address: string
  /** Already paired in the phone's Bluetooth settings */
  paired?: boolean
}

/** Small native plugin (android/.../PairedDevicesPlugin.java): the Bluetooth plugin we use can only scan, it cannot list paired devices. */
const PairedDevices = registerPlugin<{ list(): Promise<{ devices: { name?: string; address: string }[] }> }>('PairedDevices')

export type PrintResult = { ok: true } | { ok: false; reason: 'no-printer' | 'bluetooth-off' | 'blocked' | 'failed'; message: string }

async function serial() {
  const { BluetoothSerial } = await import('@e-is/capacitor-bluetooth-serial')
  return BluetoothSerial
}

/** Lists the phone's paired devices first, then adds any other device found nearby (the printer must be switched on). */
export async function findPrinters(): Promise<FoundPrinter[]> {
  const bt = await serial()
  const state = await bt.isEnabled()
  if (!state.enabled) await bt.enable()
  const seen = new Map<string, FoundPrinter>()
  try {
    const { devices } = await PairedDevices.list()
    for (const d of devices) if (d.address) seen.set(d.address, { name: d.name || d.address, address: d.address, paired: true })
  } catch {
    // no permission or no support: fall back to scanning only
  }
  try {
    const { devices } = await bt.scan()
    for (const d of devices) if (d.address && !seen.has(d.address)) seen.set(d.address, { name: d.name || d.address, address: d.address })
  } catch (e) {
    if (seen.size === 0) throw e
  }
  return [...seen.values()]
}

/** Prints go through one queue: two jobs sent to the same printer at once would both fail. */
let queue: Promise<unknown> = Promise.resolve()
const enqueue = <T>(job: () => Promise<T>): Promise<T> => {
  const run = queue.then(job, job)
  queue = run.catch(() => {})
  return run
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

function failure(e: unknown): PrintResult {
  const text = String((e as { message?: string })?.message ?? e)
  if (/permission/i.test(text)) return { ok: false, reason: 'blocked', message: 'اسمح للتطبيق بصلاحية البلوتوث من إعدادات الهاتف' }
  if (/disabled|not enabled|off/i.test(text)) return { ok: false, reason: 'bluetooth-off', message: 'شغّل البلوتوث ثم أعد المحاولة' }
  return { ok: false, reason: 'failed', message: 'تعذرت الطباعة، تأكد أن الطابعة مفتوحة وقريبة' }
}

/** Each job is drawn separately (a very tall canvas fails on phones) and all are sent over one connection. */
async function printJobs(jobs: ReceiptLine[][], printer: PrinterSettings): Promise<PrintResult> {
  if (!isNative()) return printViaBrowser(jobs.flat(), printer)
  if (!printer.address) return { ok: false, reason: 'no-printer', message: 'اختر الطابعة من الإعدادات أولاً' }
  const address = printer.address
  return enqueue(async () => {
    try {
      const bytes: number[] = []
      for (const lines of jobs) {
        const { rgba, width, height } = await drawReceipt(lines, paperDots(printer.paperWidth))
        bytes.push(...encodeBitmap(toBitmap(rgba, width, height), height))
      }
      await sendToPrinter(address, bytes)
      return { ok: true } as PrintResult
    } catch (e) {
      return failure(e)
    }
  })
}

export const printLines = (lines: ReceiptLine[], printer: PrinterSettings) => printJobs([lines], printer)

/** Prints barcode labels; `labels` holds one entry per label (repeat for copies). */
export function printLabels(labels: ReceiptLine[][], printer: PrinterSettings) {
  const PER_JOB = 25
  const jobs: ReceiptLine[][] = []
  for (let i = 0; i < labels.length; i += PER_JOB) jobs.push(labels.slice(i, i + PER_JOB).flat())
  return printJobs(jobs, printer)
}
