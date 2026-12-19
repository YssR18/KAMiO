/** Printing: Bluetooth thermal printer in the Android app, browser print dialog elsewhere. */
import { registerPlugin } from '@capacitor/core'

import { drawReceipt, encodeBitmap, paperDots, thresholdFor, toBitmap } from './escpos'
import { drawLabel, parseLabelSize, tsplLabels } from './label'
import { isNative } from './native'
import { type ReceiptLine, receiptHtml } from './receipt'
import type { PrinterSettings } from './types'

export interface FoundPrinter {
  name: string
  address: string
  /** Already paired in the phone's Bluetooth settings */
  paired?: boolean
  /** Looks like a printer (by Bluetooth class or name), so it is listed first */
  likely?: boolean
}

interface RawDevice {
  name?: string
  address: string
  /** Bluetooth major device class (0x600 = imaging / printer) */
  deviceClass?: number
}

interface BluetoothStatus {
  supported: boolean
  enabled: boolean
  granted: boolean
  locationOn: boolean
  sdk: number
}

/**
 * Small native plugin (android/.../PairedDevicesPlugin.java). The serial plugin we print with can only scan, and its
 * scan never answers on Android 12+ when the scan permission was not granted first, so listing, scanning and the
 * permissions are done here instead.
 */
const Bluetooth = registerPlugin<{
  status(): Promise<BluetoothStatus>
  list(): Promise<{ devices: RawDevice[] }>
  discover(options?: { duration?: number }): Promise<{ devices: RawDevice[]; error?: 'disabled' | 'unsupported' | 'failed' }>
  /** Sends raw printer bytes (base64) over one Bluetooth connection and answers when the printer is done. */
  print(options: { address: string; data: string }): Promise<void>
  stopDiscovery(): Promise<void>
  openSettings(): Promise<void>
  addListener(event: 'found', cb: (d: RawDevice) => void): Promise<{ remove(): Promise<void> }>
}>('PairedDevices')

export type PrintResult = { ok: true } | { ok: false; reason: 'no-printer' | 'bluetooth-off' | 'blocked' | 'failed'; message: string }

/** No native call may keep the screen waiting for ever: after `ms` the promise fails and the caller can carry on. */
function withTimeout<T>(p: Promise<T>, ms: number, what: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`timeout: ${what}`)), ms)
    p.then(
      (v) => {
        clearTimeout(t)
        resolve(v)
      },
      (e) => {
        clearTimeout(t)
        reject(e)
      },
    )
  })
}

const PRINTER_NAME = /print|pos|mtp|rpp|pt-?\d|xp-|gprinter|zj-?|jk|mhp|btp|thermal|receipt|hm-|spp|bluetooth printer/i
const toPrinter = (d: RawDevice, paired: boolean): FoundPrinter => ({
  name: d.name || d.address,
  address: d.address,
  paired,
  likely: d.deviceClass === 0x600 || PRINTER_NAME.test(d.name ?? ''),
})

/** Printers first, then paired devices, then the rest. */
export const sortPrinters = (list: FoundPrinter[]) =>
  [...list].sort((a, b) => Number(!!b.likely) - Number(!!a.likely) || Number(!!b.paired) - Number(!!a.paired) || a.name.localeCompare(b.name))

export const bluetoothStatus = () => withTimeout(Bluetooth.status(), 5000, 'status')
export const openBluetoothSettings = () => Bluetooth.openSettings().catch(() => {})

/** Bluetooth must be on (the person switches it on: Android 13+ does not let apps do it). */
async function ensureEnabled() {
  const st = await bluetoothStatus()
  if (!st.supported) throw new Error('Bluetooth not supported')
  if (!st.enabled) throw new Error('Bluetooth disabled')
  return st
}

/** The phone's paired devices. Asks for the Bluetooth permission the first time. */
export async function pairedPrinters(): Promise<FoundPrinter[]> {
  await ensureEnabled()
  const { devices } = await withTimeout(Bluetooth.list(), 60000, 'list') // the permission dialog may stay open a while
  return sortPrinters(devices.filter((d) => d.address).map((d) => toPrinter(d, true)))
}

/** Looks for other devices nearby (the printer must be switched on). Every device is reported as soon as it is found; always ends. */
export async function scanNearby(onFound: (d: FoundPrinter) => void, seconds = 10): Promise<void> {
  await ensureEnabled()
  const handle = await Bluetooth.addListener('found', (d) => d.address && onFound(toPrinter(d, false)))
  try {
    const r = await withTimeout(Bluetooth.discover({ duration: seconds * 1000 }), (seconds + 70) * 1000, 'discover')
    for (const d of r.devices) if (d.address) onFound(toPrinter(d, false))
    if (r.error === 'failed') throw new Error('scan failed')
  } finally {
    void handle.remove()
  }
}

export const stopScan = () => Bluetooth.stopDiscovery().catch(() => {})

/** Prints go through one queue: two jobs sent to the same printer at once would both fail. */
let queue: Promise<unknown> = Promise.resolve()
const enqueue = <T>(job: () => Promise<T>): Promise<T> => {
  const run = queue.then(job, job)
  queue = run.catch(() => {})
  return run
}

/** base64 of the bytes, built in pieces (one huge String.fromCharCode call would overflow the stack). */
function toBase64(bytes: ArrayLike<number>) {
  let bin = ''
  for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode.apply(null, Array.prototype.slice.call(bytes, i, i + 8192) as number[])
  return btoa(bin)
}

/**
 * Sends the bytes through the app's own Bluetooth code (the KARNI app's method: one SPP connection, 1 KB pieces, waits for
 * the printer to finish before closing). The time limit is generous but finite: a printer that never answers must not freeze the queue.
 */
async function sendToPrinter(address: string, bytes: number[]) {
  await ensureEnabled()
  await withTimeout(Bluetooth.print({ address, data: toBase64(bytes) }), 60000 + Math.ceil(bytes.length / 4), 'print')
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
  table.t { table-layout: fixed; } .t td { word-break: break-word; } .t td.n { width: 17%; text-align: center; }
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
  if (/timeout/i.test(text)) return { ok: false, reason: 'failed', message: 'الطابعة لا تستجيب، تأكد أنها مفتوحة وقريبة ثم أعد المحاولة' }
  if (/read failed|socket|connect|refused|closed/i.test(text)) return { ok: false, reason: 'failed', message: 'تعذر الاتصال بالطابعة، تأكد أنها مفتوحة وقريبة ومقترنة بالهاتف' }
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
      const threshold = thresholdFor(printer.thickness)
      for (const lines of jobs) {
        const { rgba, width, height } = await drawReceipt(lines, paperDots(printer.paperWidth))
        bytes.push(...encodeBitmap(toBitmap(rgba, width, height, threshold), height, { cut: printer.cut ?? 'manual', feed: printer.feed ?? 7 }))
      }
      await sendToPrinter(address, bytes)
      return { ok: true } as PrintResult
    } catch (e) {
      return failure(e)
    }
  })
}

export const printLines = (lines: ReceiptLine[], printer: PrinterSettings) => printJobs([lines], printer)

/** Prints barcode labels on the receipt printer; `labels` holds one entry per label (repeat for copies). */
export function printLabels(labels: ReceiptLine[][], printer: PrinterSettings) {
  const PER_JOB = 25
  const jobs: ReceiptLine[][] = []
  for (let i = 0; i < labels.length; i += PER_JOB) jobs.push(labels.slice(i, i + PER_JOB).flat())
  return printJobs(jobs, printer)
}

export interface LabelItem {
  name: string
  code: string
  /** Price text already formatted (leave out to print no price) */
  price?: string
  copies: number
}

/**
 * Prints barcode labels. With a label printer chosen in the settings they go there in TSPL, one bitmap per product and the
 * number of copies in the PRINT command; otherwise they are drawn as receipt lines on the receipt printer.
 */
export async function printLabelItems(items: LabelItem[], printer: PrinterSettings, fallback: () => ReceiptLine[][]): Promise<PrintResult> {
  if (!isNative() || !printer.labelAddress) return printLabels(fallback(), printer)
  const address = printer.labelAddress
  return enqueue(async () => {
    try {
      const [w, h] = parseLabelSize(printer.labelSize)
      const rotate = !!printer.labelRotate
      const pictures = []
      let size = { w, h }
      for (const it of items) {
        const pic = await drawLabel({ name: printer.labelName !== false ? it.name : undefined, code: it.code, price: printer.labelPrice !== false ? it.price : undefined }, w, h, rotate)
        size = { w: pic.widthMm, h: pic.heightMm }
        pictures.push({ rgba: pic.rgba, width: pic.width, height: pic.height, copies: it.copies })
      }
      await sendToPrinter(address, tsplLabels(pictures, size, printer.labelInvert))
      return { ok: true } as PrintResult
    } catch (e) {
      return failure(e)
    }
  })
}
