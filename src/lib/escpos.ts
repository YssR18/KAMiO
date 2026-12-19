/**
 * ESC/POS encoding for thermal printers.
 * Arabic is drawn as a bitmap (many printers have no Arabic font) and sent as raster graphics.
 */
import { drawBarcode } from './barcode'
import type { ReceiptLine } from './receipt'

/** Printable width in dots: 58 mm paper = 384, 80 mm paper = 576. */
export const paperDots = (paperWidth: '58' | '80') => (paperWidth === '80' ? 576 : 384)

const INIT = [0x1b, 0x40]
const FEED = (lines: number) => [0x1b, 0x64, lines]
/** Rows per `GS v 0` command (the KARNI app sends 200 and its printers cope with it). */
const STRIP_ROWS = 200

/** Black/white cut-off per print darkness: a higher number makes more of the anti-aliased text black (thicker). */
export const THRESHOLDS = { light: 140, normal: 165, bold: 195 } as const
export const thresholdFor = (thickness?: 'light' | 'normal' | 'bold') => THRESHOLDS[thickness ?? 'normal'] ?? THRESHOLDS.normal

/** Packs an RGBA image into 1-bit rows (MSB first, 1 = black). */
export function toBitmap(rgba: Uint8ClampedArray | Uint8Array, width: number, height: number, threshold: number = THRESHOLDS.normal) {
  const bytesPerRow = Math.ceil(width / 8)
  const out = new Uint8Array(bytesPerRow * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      const alpha = rgba[i + 3] / 255
      // Composite on white so transparent pixels stay blank.
      const lum = (0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]) * alpha + 255 * (1 - alpha)
      if (lum < threshold) out[y * bytesPerRow + (x >> 3)] |= 0x80 >> (x & 7)
    }
  }
  return { data: out, bytesPerRow }
}

export interface FeedOptions {
  cut?: 'auto' | 'manual'
  /** Lines fed in manual mode */
  feed?: number
}

/** The bytes that end a receipt: feed 4 lines and cut (printer with a cutter), or feed N lines so the person can tear it. */
export function endOfReceipt({ cut = 'manual', feed = 7 }: FeedOptions = {}): number[] {
  if (cut === 'auto') return [...FEED(4), 0x1d, 0x56, 0x42, 0x00]
  return FEED(Math.max(0, Math.min(60, Math.round(feed))))
}

/** Builds the byte stream of one receipt: init, bitmap in `GS v 0` strips, then the ending (cut or feed). */
export function encodeBitmap(bitmap: { data: Uint8Array; bytesPerRow: number }, height: number, end: FeedOptions = {}): number[] {
  const bytes: number[] = [...INIT]
  const { data, bytesPerRow } = bitmap
  for (let y = 0; y < height; y += STRIP_ROWS) {
    const rows = Math.min(STRIP_ROWS, height - y)
    bytes.push(0x1d, 0x76, 0x30, 0x00, bytesPerRow & 0xff, bytesPerRow >> 8, rows & 0xff, rows >> 8)
    const slice = data.subarray(y * bytesPerRow, (y + rows) * bytesPerRow)
    for (let i = 0; i < slice.length; i++) bytes.push(slice[i])
  }
  bytes.push(...endOfReceipt(end))
  return bytes
}

/** Draws receipt lines on a canvas (right-to-left) and returns the pixels. Browser only. */
export async function drawReceipt(lines: ReceiptLine[], widthDots: number) {
  const family = '"Cairo Variable", Cairo, Tahoma, sans-serif'
  await Promise.all([document.fonts.load(`24px ${family}`), document.fonts.load(`bold 24px ${family}`)]).catch(() => {})

  const pad = 10
  const inner = widthDots - pad * 2
  const measure = document.createElement('canvas').getContext('2d')!
  measure.direction = 'rtl'

  const wrap = (text: string, font: string) => {
    measure.font = font
    const words = text.split(/\s+/).filter(Boolean)
    const rows: string[] = []
    let cur = ''
    for (const w of words) {
      const next = cur ? `${cur} ${w}` : w
      if (cur && measure.measureText(next).width > inner) {
        rows.push(cur)
        cur = w
      } else cur = next
    }
    if (cur) rows.push(cur)
    return rows.length ? rows : ['']
  }

  type Op = { y: number; draw: (ctx: CanvasRenderingContext2D) => void }
  const ops: Op[] = []
  let y = 6
  const fs = widthDots > 400 ? 26 : 24
  for (const l of lines) {
    if (l.t === 'rule') {
      const yy = y + 6
      ops.push({ y: yy, draw: (c) => { c.fillRect(pad, yy, inner, 2) } })
      y += 14
    } else if (l.t === 'barcode') {
      const bars = drawBarcode(l.code, inner - 20)
      if (bars) {
        const yy = y + 4
        ops.push({ y: yy, draw: (c) => { c.drawImage(bars, Math.round((widthDots - bars.width) / 2), yy) } })
        y += bars.height + 12
      }
    } else if (l.t === 'title' || l.t === 'center' || l.t === 'text') {
      const size = l.t === 'title' ? fs + 8 : fs
      const font = `${l.t === 'title' || (l.t === 'center' && l.bold) ? 'bold ' : ''}${size}px ${family}`
      for (const row of wrap(l.text, font)) {
        const yy = y
        ops.push({
          y: yy,
          draw: (c) => {
            c.font = font
            c.textAlign = l.t === 'text' ? 'right' : 'center'
            c.fillText(row, l.t === 'text' ? widthDots - pad : widthDots / 2, yy)
          },
        })
        y += size + 10
      }
    } else if (l.t === 'row' || l.t === 'item') {
      const font = `${l.t === 'row' && l.bold ? 'bold ' : ''}${fs}px ${family}`
      const label = l.t === 'row' ? l.label : l.name
      const value = l.value
      measure.font = font
      const valueW = measure.measureText(value).width
      const labelRows = (() => {
        measure.font = font
        const words = label.split(/\s+/).filter(Boolean)
        const rows: string[] = []
        let cur = ''
        for (const w of words) {
          const next = cur ? `${cur} ${w}` : w
          if (cur && measure.measureText(next).width > inner - valueW - 12) {
            rows.push(cur)
            cur = w
          } else cur = next
        }
        if (cur) rows.push(cur)
        return rows.length ? rows : ['']
      })()
      labelRows.forEach((row, i) => {
        const yy = y
        ops.push({
          y: yy,
          draw: (c) => {
            c.font = font
            c.textAlign = 'right'
            c.fillText(row, widthDots - pad, yy)
            if (i === 0) {
              c.textAlign = 'left'
              c.fillText(value, pad, yy)
            }
          },
        })
        y += fs + 8
      })
      if (l.t === 'item') {
        const yy = y
        ops.push({ y: yy, draw: (c) => { c.font = `${fs - 3}px ${family}`; c.textAlign = 'right'; c.fillText(l.detail, widthDots - pad, yy) } })
        y += fs + 6
      }
    }
  }
  const height = Math.ceil(y + 12)
  const canvas = document.createElement('canvas')
  canvas.width = widthDots
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, widthDots, height)
  ctx.fillStyle = '#000'
  ctx.direction = 'rtl'
  ctx.textBaseline = 'top'
  for (const op of ops) op.draw(ctx)
  const img = ctx.getImageData(0, 0, widthDots, height)
  return { canvas, rgba: img.data, width: widthDots, height }
}
