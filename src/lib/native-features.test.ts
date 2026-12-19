// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { encodeBitmap, endOfReceipt, thresholdFor, toBitmap } from './escpos'
import { checkPin, makePinRecord } from './pin'
import { isValidEan13 } from './barcode'
import { entryReceipt, invoiceReceipt, labelReceipt, receiptHtml } from './receipt'
import { fixtureSettings } from './fixtures'
import { sortPrinters } from './printer'
import { parseLabelSize, tsplLabels } from './label'

describe('PIN hashing', () => {
  it('accepts the right PIN and rejects a wrong one, never storing the PIN', async () => {
    const rec = await makePinRecord('123456')
    expect(JSON.stringify(rec)).not.toContain('123456')
    expect(await checkPin('123456', rec)).toBe(true)
    expect(await checkPin('654321', rec)).toBe(false)
  })
  it('uses a different salt each time', async () => {
    const a = await makePinRecord('123456')
    const b = await makePinRecord('123456')
    expect(a.pinHash).not.toBe(b.pinHash)
  })
})

describe('ESC/POS encoding', () => {
  it('packs black pixels MSB first', () => {
    const rgba = new Uint8ClampedArray(8 * 4)
    for (let x = 0; x < 8; x++) rgba.set(x === 0 || x === 7 ? [0, 0, 0, 255] : [255, 255, 255, 255], x * 4)
    const bm = toBitmap(rgba, 8, 1)
    expect([...bm.data]).toEqual([0b10000001])
  })
  it('treats transparent pixels as white', () => {
    expect([...toBitmap(new Uint8ClampedArray([0, 0, 0, 0]), 1, 1).data]).toEqual([0])
  })
  it('splits tall images into GS v 0 strips with correct headers', () => {
    const w = 16
    const h = 300
    const bytes = encodeBitmap({ data: new Uint8Array((w / 8) * h), bytesPerRow: w / 8 }, h, { cut: 'manual', feed: 3 })
    expect(bytes.slice(0, 2)).toEqual([0x1b, 0x40])
    expect(bytes.slice(2, 10)).toEqual([0x1d, 0x76, 0x30, 0, 2, 0, 200, 0])
    // 2 strips: 200 + 100 rows
    const total = 2 + 2 * 8 + 2 * h + 3
    expect(bytes.length).toBe(total)
    expect(bytes.slice(-3)).toEqual([0x1b, 0x64, 3])
  })
  it('ends a receipt with a feed (tear by hand, default 7 lines) or with feed + cut', () => {
    expect(endOfReceipt()).toEqual([0x1b, 0x64, 7])
    expect(endOfReceipt({ cut: 'manual', feed: 99 })).toEqual([0x1b, 0x64, 60])
    expect(endOfReceipt({ cut: 'auto' })).toEqual([0x1b, 0x64, 4, 0x1d, 0x56, 0x42, 0x00])
  })
  it('makes thicker text with a higher black threshold', () => {
    const grey = new Uint8ClampedArray([180, 180, 180, 255])
    expect([...toBitmap(grey, 1, 1, thresholdFor('normal')).data]).toEqual([0])
    expect([...toBitmap(grey, 1, 1, thresholdFor('bold')).data]).toEqual([0x80])
  })
})

describe('receipts', () => {
  const printer = fixtureSettings.printer
  const inv = { id: 'i', number: 5, type: 'sale' as const, items: [{ productId: 'p', name: 'سكر <b>', quantity: 2, price: 100 }], discount: 10, paid: 50, priceLevel: 1 as const, date: new Date().toISOString() }
  it('builds invoice lines with totals and escapes HTML', () => {
    const lines = invoiceReceipt(inv, undefined, printer)
    expect(lines.some((l) => l.t === 'row' && l.label === 'الصافي')).toBe(true)
    const html = receiptHtml(lines)
    expect(html).toContain('&lt;b&gt;')
    expect(html).not.toContain('<b>')
  })
  it('lays items out as a table: name, quantity, price, total, with the invoice number as a barcode at the bottom', () => {
    const lines = invoiceReceipt(inv, undefined, printer)
    const cols = lines.filter((l) => l.t === 'cols') as { t: 'cols'; cells: string[]; head?: boolean }[]
    expect(cols[0]).toMatchObject({ head: true, cells: ['المنتج', 'الكمية', 'السعر', 'المجموع'] })
    expect(cols[1].cells).toEqual(['سكر <b>', '2', '100', '200'])
    expect(lines.at(-1)).toMatchObject({ t: 'barcode', code: '5' })
    const html = receiptHtml(lines)
    expect(html).toContain('<table class="t">')
    expect(html.match(/<td class="n">/g)).toHaveLength(6)
  })
  it('builds a payment voucher', () => {
    const lines = entryReceipt({ id: 'e', customerId: 'c', kind: 'payment', amount: 10, note: 'x', date: new Date().toISOString() }, { id: 'c', name: 'أحمد', phone: '', address: '', canBorrow: true, openingBalance: 0, createdAt: '' }, printer, 0)
    expect(lines[1]).toEqual({ t: 'center', text: 'سند قبض' })
  })
})

describe('currency switch and labels', () => {
  const printer = { ...fixtureSettings.printer }
  const inv = { id: 'i', number: 1, type: 'sale' as const, items: [{ productId: 'p', name: 'x', quantity: 1, price: 100 }], discount: 0, paid: 100, priceLevel: 1 as const, date: new Date().toISOString() }
  it('hides the currency on receipts when switched off', () => {
    const on = invoiceReceipt(inv, undefined, printer).filter((l) => l.t === 'row').map((l) => (l as { value: string }).value)
    const off = invoiceReceipt(inv, undefined, { ...printer, showCurrency: false }).filter((l) => l.t === 'row').map((l) => (l as { value: string }).value)
    expect(on.every((v) => v.includes('د.ج'))).toBe(true)
    expect(off.some((v) => v.includes('د.ج'))).toBe(false)
  })
  it('builds a label with name, bars and price, each optional', () => {
    const product = { id: 'p', name: 'سكر', barcode: '2001234567893', buyPrice: 1, quantity: 1, prices: [10, 12, 14] as [number, number, number], source: 'manual' as const, unit: 'قطعة' }
    expect(labelReceipt(product, printer).map((l) => l.t)).toEqual(['center', 'barcode', 'center', 'rule'])
    expect(labelReceipt(product, { ...printer, labelName: false, labelPrice: false }).map((l) => l.t)).toEqual(['barcode', 'rule'])
    expect(labelReceipt(product, printer, 2)[2]).toEqual({ t: 'center', text: '14 د.ج', bold: true })
  })
  it('validates EAN-13 check digits', () => {
    expect(isValidEan13('4006381333931')).toBe(true)
    expect(isValidEan13('4006381333932')).toBe(false)
    expect(isValidEan13('abc')).toBe(false)
  })
})

describe('printer list order', () => {
  it('lists printers first, then other paired devices, then the rest', () => {
    const sorted = sortPrinters([
      { name: 'Speaker', address: '3', paired: false },
      { name: 'Phone', address: '2', paired: true },
      { name: 'MTP-II', address: '1', paired: true, likely: true },
    ])
    expect(sorted.map((d) => d.address)).toEqual(['1', '2', '3'])
  })
})

describe('TSPL labels', () => {
  const text = (bytes: number[]) => String.fromCharCode(...bytes)
  it('parses label sizes and falls back to 50x30', () => {
    expect(parseLabelSize('40x20')).toEqual([40, 20])
    expect(parseLabelSize(undefined)).toEqual([50, 30])
    expect(parseLabelSize('abc')).toEqual([50, 30])
  })
  it('sends the header, a bitmap where 1 is white and 0 is black, and the copies', () => {
    // 8x2 picture: first pixel of the first row black, everything else white
    const rgba = new Uint8ClampedArray(8 * 2 * 4).fill(255)
    rgba.set([0, 0, 0, 255], 0)
    const out = tsplLabels([{ rgba, width: 8, height: 2, copies: 3 }], { w: 40, h: 30 })
    const s = text(out)
    expect(s.startsWith('SIZE 40 mm,30 mm\r\nGAP 2 mm,0 mm\r\nDIRECTION 0,0\r\nREFERENCE 0,0\r\nSET TEAR ON\r\nCLS\r\nBITMAP 0,0,1,2,0,')).toBe(true)
    const start = s.indexOf('BITMAP 0,0,1,2,0,') + 'BITMAP 0,0,1,2,0,'.length
    expect(out.slice(start, start + 2)).toEqual([0b01111111, 0xff])
    expect(s.endsWith('\r\nPRINT 3,1\r\n')).toBe(true)
    const inverted = tsplLabels([{ rgba, width: 8, height: 2, copies: 1 }], { w: 40, h: 30 }, true)
    expect(inverted.slice(start, start + 2)).toEqual([0b10000000, 0x00])
  })
})
