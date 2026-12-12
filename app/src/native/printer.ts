import { drawReceipt, encodeBitmap, paperDots, toBitmap } from './escpos'
import { isNative, sleep } from './native'
import { type ReceiptLine, receiptHtml } from './receipt'
export type PrintResult = { ok: true } | { ok: false; message: string }
async function serial() { return (await import('@e-is/capacitor-bluetooth-serial')).BluetoothSerial }
export async function findPrinters() {
  const bt = await serial()
  if (!(await bt.isEnabled()).enabled) await bt.enable()
  const { devices } = await bt.scan()
  const seen = new Map<string, { name: string; address: string }>()
  for (const d of devices) if (d.address) seen.set(d.address, { name: d.name || d.address, address: d.address })
  return [...seen.values()]
}
async function send(address: string, bytes: number[]) {
  const bt = await serial()
  if (!(await bt.isEnabled()).enabled) await bt.enable()
  try { await bt.connect({ address }) } catch { await bt.connectInsecure({ address }) }
  try {
    for (let i = 0; i < bytes.length; i += 512) { await bt.write({ address, value: bytes.slice(i, i + 512) }); await sleep(25) }
    await sleep(600)
  } finally { await bt.disconnect({ address }).catch(() => {}) }
}
function viaBrowser(lines: ReceiptLine[], paper: '58' | '80'): PrintResult {
  const w = window.open('', '_blank', 'width=420,height=640')
  if (!w) return { ok: false, message: 'تعذر فتح نافذة الطباعة' }
  w.document.write(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>طباعة</title><style>@page{size:${paper}mm auto;margin:3mm}body{font-family:Tahoma,sans-serif;width:${Number(paper) - 6}mm;margin:0 auto;font-size:12px;color:#000}h1{font-size:16px;text-align:center;margin:4px 0}.c{text-align:center}table{width:100%;border-collapse:collapse}td{padding:2px 0;text-align:right}td+td{text-align:left}.b td{font-weight:bold}hr{border:0;border-top:1px dashed #000}</style></head><body>${receiptHtml(lines)}<script>window.onload=function(){window.print();setTimeout(function(){window.close()},300)}<\/script></body></html>`)
  w.document.close()
  return { ok: true }
}
export async function printLines(lines: ReceiptLine[], paper: '58' | '80', address?: string): Promise<PrintResult> {
  if (!isNative()) return viaBrowser(lines, paper)
  if (!address) return { ok: false, message: 'اختر الطابعة من الإعدادات أولاً' }
  try {
    const { rgba, width, height } = await drawReceipt(lines, paperDots(paper))
    await send(address, encodeBitmap(toBitmap(rgba, width, height), height))
    return { ok: true }
  } catch (e) {
    const t = String((e as any)?.message ?? e)
    if (/disabled|not enabled|off/i.test(t)) return { ok: false, message: 'شغّل البلوتوث ثم أعد المحاولة' }
    return { ok: false, message: 'تعذرت الطباعة، تأكد أن الطابعة مفتوحة وقريبة' }
  }
}
