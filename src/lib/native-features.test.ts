// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { encodeBitmap, toBitmap } from './escpos'
import { checkPin, makePinRecord } from './pin'
import { isValidEan13 } from './barcode'
import { entryReceipt, invoiceReceipt, labelReceipt, receiptHtml } from './receipt'
import { fixtureSettings } from './fixtures'
import { sortPrinters } from './printer'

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
    const bytes = encodeBitmap({ data: new Uint8Array((w / 8) * h), bytesPerRow: w / 8 }, h, 3)
    expect(bytes.slice(0, 2)).toEqual([0x1b, 0x40])
    expect(bytes.slice(2, 10)).toEqual([0x1d, 0x76, 0x30, 0, 2, 0, 128, 0])
    // 3 strips: 128 + 128 + 44 rows
    const total = 2 + 3 * 8 + 2 * h + 3
    expect(bytes.length).toBe(total)
    expect(bytes.slice(-3)).toEqual([0x1b, 0x64, 3])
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
