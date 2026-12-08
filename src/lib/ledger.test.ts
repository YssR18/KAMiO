import { describe, expect, it } from 'vitest'

import { generateBarcode } from './format'
import { balanceSteps } from './ledger'
import type { AccountEntry, Customer } from './types'

describe('balanceSteps', () => {
  it('gives the balance before and after each entry', () => {
    const c = { id: 'c1', openingBalance: 100 } as Customer
    const e = (id: string, date: string, kind: 'debt' | 'payment', amount: number) => ({ id, customerId: 'c1', date, kind, amount }) as AccountEntry
    const s = balanceSteps(c, [], [e('a', '2026-01-01', 'debt', 50), e('b', '2026-01-02', 'payment', 120)])
    expect(s.get('entry:a')).toEqual({ before: 100, after: 150 })
    expect(s.get('entry:b')).toEqual({ before: 150, after: 30 })
  })
})

describe('generateBarcode', () => {
  it('makes a valid unique EAN-13', () => {
    const code = generateBarcode([])
    expect(code).toMatch(/^200\d{10}$/)
    const d = code.split('').map(Number)
    const sum = d.slice(0, 12).reduce((a, x, i) => a + x * (i % 2 ? 3 : 1), 0)
    expect((10 - (sum % 10)) % 10).toBe(d[12])
    expect(generateBarcode([code])).not.toBe(code)
  })
})
