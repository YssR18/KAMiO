import { beforeEach, describe, expect, it } from 'vitest'

import { backupCounts, deleteBackup, listBackups, parseBackup, parseBackupName, portableFromSnapshot, readBackup, saveBackup, writeDailyBackup } from './backups'

const snapshot = {
  products: [{ id: 'p1' }],
  customers: [{ id: 'c1' }, { id: 'c2' }],
  suppliers: [],
  supplierEntries: [],
  categories: ['مواد غذائية'],
  invoices: [{ id: 'i1' }],
  entries: [],
  settings: { dark: false, pinHash: 'secret-hash', pinSalt: 'secret-salt', pinIsDefault: false, fingerprint: true, autoBackup: true, lastUser: 'أحمد' },
}

describe('backup file names', () => {
  it('reads the kind and date of every kind of copy', () => {
    expect(parseBackupName('logout-2026-12-21T02-44-10Z.json')).toEqual({ kind: 'logout', date: '2026-12-21T02:44:10.000Z' })
    expect(parseBackupName('manual-2026-12-21T02-44-10Z.json')?.kind).toBe('manual')
    expect(parseBackupName('safety-2026-12-21T02-44-10Z.json')?.kind).toBe('safety')
    expect(parseBackupName('backup-2026-12-19.json')).toEqual({ kind: 'daily', date: '2026-12-19T00:00:00.000Z' })
    expect(parseBackupName('notes.txt')).toBeNull()
  })
})

describe('backup file content', () => {
  it('never carries the password and keeps the remembered user name', () => {
    const file = JSON.parse(portableFromSnapshot(JSON.stringify(snapshot)))
    expect(file.app).toBe('daftar-almabiat')
    expect(JSON.stringify(file)).not.toContain('secret')
    expect(file.settings.lastUser).toBe('أحمد')
    expect(backupCounts(file)).toEqual({ invoices: 1, customers: 2, products: 1 })
  })
  it('reads an export, an older daily copy, and rejects anything else', () => {
    expect(parseBackup(portableFromSnapshot(JSON.stringify(snapshot))).invoices).toHaveLength(1)
    expect(parseBackup(JSON.stringify(snapshot)).settings).not.toHaveProperty('pinHash')
    expect(() => parseBackup('{"app":"other","products":[],"customers":[],"invoices":[],"entries":[]}')).toThrow()
    expect(() => parseBackup('{"hello":1}')).toThrow()
    expect(() => parseBackup('not json')).toThrow()
  })
})

describe('stored copies (browser list)', () => {
  beforeEach(() => window.localStorage.clear())
  const json = portableFromSnapshot(JSON.stringify(snapshot))

  it('saves, lists newest first, reads back and deletes', async () => {
    await saveBackup('manual', json)
    await new Promise((r) => setTimeout(r, 1100)) // names carry the second
    await saveBackup('logout', json)
    const list = await listBackups()
    expect(list.map((b) => b.kind)).toEqual(['logout', 'manual'])
    expect(parseBackup(await readBackup(list[0].name)).customers).toHaveLength(2)
    await deleteBackup(list[0].name)
    expect((await listBackups()).map((b) => b.kind)).toEqual(['manual'])
  })

  it('writes one daily copy per day', async () => {
    expect(await writeDailyBackup(json)).toBe(true)
    expect(await writeDailyBackup(json)).toBe(false)
    expect((await listBackups()).filter((b) => b.kind === 'daily')).toHaveLength(1)
  })
})
