/** Barcode drawing for labels (browser only). Uses EAN-13 when the number is a valid EAN-13, otherwise Code 128. */
import JsBarcode from 'jsbarcode'

export function isValidEan13(code: string) {
  if (!/^\d{13}$/.test(code)) return false
  const sum = [...code.slice(0, 12)].reduce((s, d, i) => s + Number(d) * (i % 2 === 0 ? 1 : 3), 0)
  return (10 - (sum % 10)) % 10 === Number(code[12])
}

/** Draws the barcode with its number underneath; narrows the bars until it fits `maxWidth`. Returns null if the code cannot be encoded. */
export function drawBarcode(code: string, maxWidth: number, height = 64): HTMLCanvasElement | null {
  const value = code.trim()
  if (!value) return null
  const format = isValidEan13(value) ? 'EAN13' : 'CODE128'
  for (const width of [3, 2, 1]) {
    const canvas = document.createElement('canvas')
    try {
      JsBarcode(canvas, value, { format, width, height, displayValue: true, fontSize: 20, margin: 0, textMargin: 2, background: '#ffffff', lineColor: '#000000' })
    } catch {
      return null
    }
    if (canvas.width <= maxWidth || width === 1) return canvas
  }
  return null
}
