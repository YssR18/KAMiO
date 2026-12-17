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

async function serial() {
  const { BluetoothSerial } = await import('@e-is/capacitor-bluetooth-serial')
  return BluetoothSerial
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

/** Switches Bluetooth on when it is off (Android 13+ does not allow apps to do it: the person must). */
async function ensureEnabled() {
  const st = await bluetoothStatus()
  if (!st.supported) throw new Error('Bluetooth not supported')
  if (st.enabled) return st
  try {
    await withTimeout((await serial()).enable(), 15000, 'enable')
  } catch {
    // the check below reports it
  }
  const after = await bluetoothStatus()
  if (!after.enabled) throw new Error('Bluetooth disabled')
  return after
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

async function sendToPrinter(address: string, bytes: number[]) {
  const bt = await serial()
  await ensureEnabled()
  // Every step has a time limit: a printer that does not answer must not freeze the print queue.
  try {
    await withTimeout(bt.connect({ address }), 20000, 'connect')
  } catch {
    await withTimeout(bt.connectInsecure({ address }), 20000, 'connect')
  }
  try {
    const CHUNK = 512
    for (let i = 0; i < bytes.length; i += CHUNK) {
      await withTimeout(bt.write({ address, value: bytes.slice(i, i + CHUNK) }), 15000, 'write')
      await sleep(25)
    }
    await sleep(600) // let the printer drain its buffer before the link closes
  } finally {
    await withTimeout(bt.disconnect({ address }), 4000, 'disconnect').catch(() => {})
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
  if (/timeout/i.test(text)) return { ok: false, reason: 'failed', message: 'الطابعة لا تستجيب، تأكد أنها مفتوحة وقريبة ثم أعد المحاولة' }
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
