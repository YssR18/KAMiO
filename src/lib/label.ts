/**
 * Barcode labels for a dedicated label printer, sent in TSPL (the language of Xprinter / TSC style label printers),
 * the way the KARNI app prints them: the label is drawn as a picture at 8 dots per mm and sent with the BITMAP command.
 */
import { drawBarcode } from './barcode'

export const DOTS_PER_MM = 8

/** Sizes offered in the settings, "widthxheight" in mm. */
export const LABEL_SIZES = ['20x40', '40x20', '50x30', '40x30', '60x40', '58x40'] as const

export const parseLabelSize = (size?: string): [number, number] => {
  const m = /^(\d{1,3})x(\d{1,3})$/.exec(size ?? '')
  return m ? [Number(m[1]), Number(m[2])] : [50, 30]
}

export interface LabelContent {
  /** Product name (omit to leave it off the label) */
  name?: string
  code: string
  /** Price text (omit to leave it off the label) */
  price?: string
}

/** Draws one label. The picture is wMm x hMm; with `rotate` it is turned 90 degrees so labels fed sideways come out upright. */
export async function drawLabel(content: LabelContent, wMm: number, hMm: number, rotate = false) {
  const family = '"Cairo Variable", Cairo, Tahoma, sans-serif'
  if (typeof document !== 'undefined' && document.fonts) await Promise.all([document.fonts.load(`24px ${family}`), document.fonts.load(`bold 24px ${family}`)]).catch(() => {})
  const W = Math.round(wMm * DOTS_PER_MM)
  const H = Math.round(hMm * DOTS_PER_MM)
  const m = 6
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = '#000'
  ctx.direction = 'rtl'
  ctx.textBaseline = 'top'
  ctx.textAlign = 'center'

  /** Largest bold font (not above `max`) in which the text fits the label width; cut with "…" as a last resort. */
  const fit = (text: string, max: number, min: number) => {
    let size = max
    for (; size > min; size -= 1) {
      ctx.font = `bold ${size}px ${family}`
      if (ctx.measureText(text).width <= W - m * 2) break
    }
    ctx.font = `bold ${size}px ${family}`
    let t = text
    while (t.length > 1 && ctx.measureText(t).width > W - m * 2) t = t.slice(0, -1)
    return { size, text: t === text ? text : `${t.trimEnd()}…` }
  }

  let top = m
  let bottom = H - m
  if (content.name) {
    const f = fit(content.name, Math.min(26, Math.round(H / 6)), 14)
    ctx.font = `bold ${f.size}px ${family}`
    ctx.fillText(f.text, W / 2, top)
    top += f.size + 6
  }
  if (content.price) {
    const f = fit(content.price, Math.min(30, Math.round(H / 5)), 16)
    ctx.font = `bold ${f.size}px ${family}`
    ctx.fillText(f.text, W / 2, bottom - f.size)
    bottom -= f.size + 6
  }
  // The bars take whatever height is left (the number under them needs about 26 dots).
  const room = bottom - top
  const bars = drawBarcode(content.code, W - m * 2, Math.max(16, Math.min(90, room - 26)))
  if (bars) ctx.drawImage(bars, Math.round((W - bars.width) / 2), top + Math.max(0, Math.round((room - bars.height) / 2)))

  if (!rotate) return { rgba: ctx.getImageData(0, 0, W, H).data, width: W, height: H, widthMm: wMm, heightMm: hMm }
  const turned = document.createElement('canvas')
  turned.width = H
  turned.height = W
  const t = turned.getContext('2d', { willReadFrequently: true })!
  t.fillStyle = '#fff'
  t.fillRect(0, 0, H, W)
  t.translate(H, 0)
  t.rotate(Math.PI / 2)
  t.drawImage(canvas, 0, 0)
  return { rgba: t.getImageData(0, 0, H, W).data, width: H, height: W, widthMm: hMm, heightMm: wMm }
}

const ascii = (text: string) => Array.from(text, (c) => c.charCodeAt(0))

/**
 * TSPL bytes for labels: one header, then for each picture `CLS`, `BITMAP` and `PRINT copies`.
 * In TSPL bitmaps a 1 bit is white and 0 is a black dot; `invert` swaps them for printers that print reversed.
 */
export function tsplLabels(
  pictures: { rgba: Uint8ClampedArray | Uint8Array; width: number; height: number; copies: number }[],
  sizeMm: { w: number; h: number },
  invert = false,
): number[] {
  const out: number[] = ascii(`SIZE ${sizeMm.w} mm,${sizeMm.h} mm\r\nGAP 2 mm,0 mm\r\nDIRECTION 0,0\r\nREFERENCE 0,0\r\nSET TEAR ON\r\n`)
  for (const pic of pictures) {
    const { rgba, width } = pic
    const height = Math.min(pic.height, sizeMm.h * DOTS_PER_MM)
    const bpr = Math.ceil(width / 8)
    out.push(...ascii(`CLS\r\nBITMAP 0,0,${bpr},${height},0,`))
    for (let y = 0; y < height; y++) {
      for (let bx = 0; bx < bpr; bx++) {
        let b = 0xff
        for (let k = 0; k < 8; k++) {
          const x = bx * 8 + k
          if (x >= width) continue
          const i = (y * width + x) * 4
          const lum = 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]
          if (rgba[i + 3] > 40 && lum < 160) b &= ~(0x80 >> k)
        }
        out.push(invert ? ~b & 255 : b)
      }
    }
    out.push(...ascii(`\r\nPRINT ${Math.max(1, Math.round(pic.copies))},1\r\n`))
  }
  return out
}
