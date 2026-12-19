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

  /** Wraps `text` into rows no wider than `maxW`; a word that is wider than the row is cut. */
  const wrapTo = (text: string, font: string, maxW: number) => {
    measure.font = font
    const rows: string[] = []
    let cur = ''
    for (const w of text.split(/\s+/).filter(Boolean)) {
      let word = w
      while (word.length > 1 && measure.measureText(word).width > maxW) {
        let n = word.length - 1
        while (n > 1 && measure.measureText(word.slice(0, n)).width > maxW) n--
        if (cur) rows.push(cur)
        cur = ''
        rows.push(word.slice(0, n))
        word = word.slice(n)
      }
      const next = cur ? `${cur} ${word}` : word
      if (cur && measure.measureText(next).width > maxW) {
        rows.push(cur)
        cur = word
      } else cur = next
    }
    if (cur) rows.push(cur)
    return rows.length ? rows : ['']
  }
  const wrap = (text: string, font: string) => wrapTo(text, font, inner)

  type Op = { y: number; draw: (ctx: CanvasRenderingContext2D) => void }
  const ops: Op[] = []
  let y = 6
  const fs = widthDots > 400 ? 26 : 24

  // Table (product | quantity | price | total): the number columns are as wide as their widest cell and the name column
  // takes the rest. The font shrinks a little when long numbers would squeeze the name column too much.
  const tableRows = lines.filter((l): l is Extract<ReceiptLine, { t: 'cols' }> => l.t === 'cols')
  const gap = 10
  const table = (() => {
    for (const size of [fs, fs - 2, fs - 4]) {
      const body = `${size}px ${family}`
      const head = `bold ${size - 3}px ${family}`
      const widths = [1, 2, 3].map((i) =>
        Math.ceil(Math.max(0, ...tableRows.map((r) => { measure.font = r.head ? head : body; return measure.measureText(r.cells[i]).width }))) + gap,
      )
      const nameW = inner - widths.reduce((a, b) => a + b, 0)
      if (nameW >= 110 || size === fs - 4) return { size, body, head, widths, nameW }
    }
    throw new Error('unreachable')
  })()
  for (const l of lines) {
    if (l.t === 'rule') {
      const yy = y + 6
      ops.push({ y: yy, draw: (c) => { c.fillRect(pad, yy, inner, 2) } })
      y += 14
    } else if (l.t === 'barcode') {
      const bars = drawBarcode(l.code, inner - 20, l.height)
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
    } else if (l.t === 'cols') {
      const { size, body, head, widths, nameW } = table
      const font = l.head ? head : body
      // centre of each number column, counted from the right edge after the name column
      const centres: number[] = []
      let edge = widthDots - pad - nameW
      for (const w of widths) {
        centres.push(edge - w / 2)
        edge -= w
      }
      wrapTo(l.cells[0], font, nameW).forEach((row, i) => {
        const yy = y
        ops.push({
          y: yy,
          draw: (c) => {
            c.font = font
            c.textAlign = 'right'
            c.fillText(row, widthDots - pad, yy)
            if (i === 0) {
              c.textAlign = 'center'
              for (let k = 0; k < 3; k++) c.fillText(l.cells[k + 1], centres[k], yy)
            }
          },
        })
        y += size + 8
      })
      y += l.head ? 0 : 4
    } else if (l.t === 'row') {
      const font = `${l.bold ? 'bold ' : ''}${fs}px ${family}`
      const label = l.label
      const value = l.value
      measure.font = font
      const valueW = measure.measureText(value).width
      const labelRows = wrapTo(label, font, inner - valueW - 12)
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
