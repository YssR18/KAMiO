/** Renders a receipt as a PNG picture (shown inside the app and saved to the device). Browser only. */
import { drawReceipt, paperDots } from './escpos'
import { isNative } from './native'
import type { ReceiptLine } from './receipt'
import type { PrinterSettings } from './types'

export async function receiptImage(lines: ReceiptLine[], printer: PrinterSettings): Promise<string> {
  const { canvas } = await drawReceipt(lines, paperDots(printer.paperWidth))
  return canvas.toDataURL('image/png')
}

const stamp = () => new Date().toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '-')

/** Saves the picture: Android → Documents/KAMiO (or the share sheet if that is not allowed); browser → download. */
export async function saveReceiptImage(dataUrl: string, prefix = 'receipt'): Promise<string> {
  const fileName = `${prefix}-${stamp()}.png`
  if (!isNative()) {
    const a = document.createElement('a')
    a.href = dataUrl
    a.download = fileName
    a.click()
    return 'تم حفظ الصورة في مجلد التنزيلات'
  }
  const data = dataUrl.slice(dataUrl.indexOf(',') + 1)
  const { Filesystem, Directory } = await import('@capacitor/filesystem')
  try {
    await Filesystem.writeFile({ path: `KAMiO/${fileName}`, directory: Directory.Documents, data, recursive: true })
    return 'تم حفظ الصورة في المستندات داخل مجلد KAMiO'
  } catch {
    // Newer Android versions may refuse writing to shared folders: let the user pick where to save.
    const { uri } = await Filesystem.writeFile({ path: fileName, directory: Directory.Cache, data })
    const { Share } = await import('@capacitor/share')
    await Share.share({ title: 'السند', dialogTitle: 'احفظ الصورة', url: uri })
    return 'اختر مكان الحفظ'
  }
}

/** Sends the picture through the phone's share sheet (WhatsApp, Telegram, Messages …); in a browser it shares the file or downloads it. */
export async function shareReceiptImage(dataUrl: string, title: string, prefix = 'receipt'): Promise<string> {
  const fileName = `${prefix}-${stamp()}.png`
  if (isNative()) {
    const { Filesystem, Directory } = await import('@capacitor/filesystem')
    const { Share } = await import('@capacitor/share')
    const { uri } = await Filesystem.writeFile({ path: fileName, directory: Directory.Cache, data: dataUrl.slice(dataUrl.indexOf(',') + 1) })
    await Share.share({ title, dialogTitle: title, url: uri })
    return ''
  }
  const blob = await (await fetch(dataUrl)).blob()
  const file = new File([blob], fileName, { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title })
    return ''
  }
  return saveReceiptImage(dataUrl, prefix)
}
