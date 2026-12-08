import { invoiceRemaining } from './format'
import type { AccountEntry, Customer, Invoice } from './types'

export interface BalanceStep {
  /** Customer balance just before this transaction */
  before: number
  /** Customer balance just after it */
  after: number
}

/**
 * Walks a customer's invoices and account entries in time order and returns the balance
 * before and after each one. Keys are `invoice:<id>` and `entry:<id>`.
 * Uses the same rules as `customerBalance` in the store.
 */
export function balanceSteps(customer: Customer, invoices: Invoice[], entries: AccountEntry[]) {
  const txs = [
    ...invoices
      .filter((i) => i.customerId === customer.id)
      .map((i) => ({ key: `invoice:${i.id}`, date: i.date, delta: i.type === 'sale' ? invoiceRemaining(i) : 0 })),
    ...entries
      .filter((e) => e.customerId === customer.id)
      .map((e) => ({ key: `entry:${e.id}`, date: e.date, delta: e.kind === 'debt' ? e.amount : -e.amount })),
  ].sort((a, b) => a.date.localeCompare(b.date) || a.key.localeCompare(b.key))

  const steps = new Map<string, BalanceStep>()
  let running = customer.openingBalance
  for (const t of txs) {
    steps.set(t.key, { before: running, after: running + t.delta })
    running += t.delta
  }
  return steps
}
