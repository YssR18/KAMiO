/**
 * Backup copies kept on the device, and exporting them to a folder the person can find.
 *
 * - Android app: copies are files in the app's private folder (`daftar/backups`). They are made automatically at every
 *   sign-out, on demand, once a day, and before a restore. Settings lists them and can restore, delete, export or share each one.
 * - Browser (and the shared preview): the same list kept in localStorage, so the screen works everywhere.
 * - Export: Android → Downloads/KAMiO/Backups (through the system's MediaStore, no permission needed; falls back to the share
 *   sheet on old phones); browser → a normal download.
 */
import { registerPlugin } from '@capacitor/core'

import { isNative } from './native'
import { shareTextFile } from './storage'
import type { BackupFile } from './types'

export type BackupKind = 'logout' | 'manual' | 'daily' | 'safety'

export interface BackupEntry {
  name: string
  kind: BackupKind
  /** ISO date of the copy */
  date: string
  /** Bytes */
  size: number
}

export const BACKUP_KIND_LABEL: Record<BackupKind, string> = {
  logout: 'عند تسجيل الخروج',
  manual: 'يدوية',
  daily: 'يومية',
  safety: 'قبل الاسترجاع',
}

/** How many copies of each kind are kept; the oldest ones go first. Manual copies are never removed automatically. */
const KEEP: Record<BackupKind, number> = { logout: 15, daily: 7, safety: 5, manual: Number.POSITIVE_INFINITY }

const DIR = 'daftar/backups'
const WEB_KEY = 'daftar-almabiat-copies'
/** Where exported files land on the phone, shown to the person */
export const EXPORT_FOLDER_LABEL = 'التنزيلات › KAMiO › Backups'
const EXPORT_FOLDER = 'KAMiO/Backups'

const NEW_NAME = /^(logout|manual|safety)-(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})Z\.json$/
const DAILY_NAME = /^backup-(\d{4}-\d{2}-\d{2})\.json$/

export function parseBackupName(name: string): { kind: BackupKind; date: string } | null {
  const m = NEW_NAME.exec(name)
  if (m) return { kind: m[1] as BackupKind, date: `${m[2]}T${m[3]}:${m[4]}:${m[5]}.000Z` }
  const d = DAILY_NAME.exec(name)
  if (d) return { kind: 'daily', date: `${d[1]}T00:00:00.000Z` }
  return null
}

const stampName = (kind: BackupKind, now: Date) => `${kind}-${now.toISOString().slice(0, 19).replace(/:/g, '-')}Z.json`
const dayKey = (d = new Date()) => d.toISOString().slice(0, 10)

// ---------- the portable file ----------

/** Turns stored data (or an older backup) into the portable backup file: the password never leaves the app. */
export function toBackupFile(data: Record<string, unknown>, createdAt?: string): BackupFile {
  const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : [])
  const { pinHash: _h, pinSalt: _s, pinIsDefault: _d, ...settings } = (data.settings ?? {}) as Record<string, unknown>
  void _h
  void _s
  void _d
  return {
    app: 'daftar-almabiat',
    version: 1,
    createdAt: createdAt ?? new Date().toISOString(),
    products: arr(data.products),
    customers: arr(data.customers),
    suppliers: arr(data.suppliers),
    supplierEntries: arr(data.supplierEntries),
    categories: arr(data.categories),
    invoices: arr(data.invoices),
    entries: arr(data.entries),
    settings: settings as BackupFile['settings'],
  }
}

/** Reads a backup file (a new export, a stored copy, or an older daily copy). Throws when it is not one. */
export function parseBackup(text: string): BackupFile {
  const d = JSON.parse(text) as Record<string, unknown> | null
  if (!d || typeof d !== 'object' || (d.app !== undefined && d.app !== 'daftar-almabiat')) throw new Error('bad file')
  for (const k of ['products', 'customers', 'invoices', 'entries']) if (!Array.isArray(d[k])) throw new Error('bad file')
  return toBackupFile(d, typeof d.createdAt === 'string' ? d.createdAt : undefined)
}

/** Portable JSON from the app's stored snapshot (which also holds the password hash). */
export const portableFromSnapshot = (snapshotJson: string) => JSON.stringify(toBackupFile(JSON.parse(snapshotJson)), null, 1)

/** What a copy holds, for the confirmation question */
export const backupCounts = (b: BackupFile) => ({ invoices: b.invoices.length, customers: b.customers.length, products: b.products.length })

// ---------- stored copies ----------

async function fs() {
  const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem')
  return { Filesystem, Directory, Encoding }
}

interface WebCopy {
  name: string
  json: string
}
function readWeb(): WebCopy[] {
  try {
    const v = JSON.parse(window.localStorage.getItem(WEB_KEY) ?? '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}
function writeWeb(list: WebCopy[]) {
  window.localStorage.setItem(WEB_KEY, JSON.stringify(list))
}

export async function listBackups(): Promise<BackupEntry[]> {
  let rows: { name: string; size: number; mtime?: number }[]
  if (isNative()) {
    try {
      const { Filesystem, Directory } = await fs()
      const { files } = await Filesystem.readdir({ path: DIR, directory: Directory.Data })
      rows = files.map((f) => ({ name: f.name, size: f.size ?? 0, mtime: typeof f.mtime === 'number' ? f.mtime : undefined }))
    } catch {
      return []
    }
  } else {
    rows = readWeb().map((c) => ({ name: c.name, size: c.json.length }))
  }
  const out: BackupEntry[] = []
  for (const r of rows) {
    const p = parseBackupName(r.name)
    if (!p) continue
    // A daily copy only knows its day; the file's own time tells when it was made.
    const date = p.kind === 'daily' && r.mtime ? new Date(r.mtime).toISOString() : p.date
    out.push({ name: r.name, kind: p.kind, date, size: r.size })
  }
  return out.sort((a, b) => b.date.localeCompare(a.date))
}

async function writeNamed(name: string, json: string) {
  if (isNative()) {
    const { Filesystem, Directory, Encoding } = await fs()
    await Filesystem.writeFile({ path: `${DIR}/${name}`, directory: Directory.Data, encoding: Encoding.UTF8, data: json, recursive: true })
    return
  }
  const list = readWeb().filter((c) => c.name !== name)
  list.push({ name, json })
  try {
    writeWeb(list)
  } catch {
    // Storage full: drop the oldest automatic copies and try once more.
    const keep = list.filter((c) => parseBackupName(c.name)?.kind === 'manual' || c.name === name)
    writeWeb(keep)
  }
}

export async function readBackup(name: string): Promise<string> {
  if (isNative()) {
    const { Filesystem, Directory, Encoding } = await fs()
    const r = await Filesystem.readFile({ path: `${DIR}/${name}`, directory: Directory.Data, encoding: Encoding.UTF8 })
    if (typeof r.data !== 'string') throw new Error('unreadable')
    return r.data
  }
  const found = readWeb().find((c) => c.name === name)
  if (!found) throw new Error('missing')
  return found.json
}

export async function deleteBackup(name: string): Promise<void> {
  if (isNative()) {
    const { Filesystem, Directory } = await fs()
    await Filesystem.deleteFile({ path: `${DIR}/${name}`, directory: Directory.Data })
    return
  }
  writeWeb(readWeb().filter((c) => c.name !== name))
}

async function prune(kind: BackupKind) {
  const same = (await listBackups()).filter((b) => b.kind === kind)
  for (const old of same.slice(KEEP[kind])) await deleteBackup(old.name).catch(() => {})
}

/** Stores a copy (`json` is the portable backup file) and removes the oldest ones of the same kind. */
export async function saveBackup(kind: BackupKind, json: string): Promise<void> {
  await writeNamed(stampName(kind, new Date()), json)
  await prune(kind)
}

/** Today's automatic copy; does nothing when there already is one. Returns true when a file was written. */
export async function writeDailyBackup(json: string): Promise<boolean> {
  const name = `backup-${dayKey()}.json`
  if ((await listBackups()).some((b) => b.name === name)) return false
  await writeNamed(name, json)
  await prune('daily')
  return true
}

// ---------- export ----------

const KamioFiles = registerPlugin<{
  /** Writes a file under Downloads/<folder> through MediaStore (Android 10 and newer) */
  saveToDownloads(options: { name: string; data: string; folder: string; mime: string }): Promise<{ uri: string; path: string }>
}>('KamioFiles')

function utf8ToBase64(text: string) {
  const bytes = new TextEncoder().encode(text)
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}

function browserDownload(fileName: string, json: string) {
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  a.click()
  URL.revokeObjectURL(url)
}

const pad = (n: number) => String(n).padStart(2, '0')
/** File name for exporting the current data, e.g. KAMiO-backup-2026-12-21-0344.json (local time) */
export const exportFileName = (d = new Date()) => `KAMiO-backup-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.json`

/**
 * Saves a backup file where it is easy to find (Downloads/KAMiO/Backups on the phone) and returns a sentence telling where.
 * When the phone does not allow it, the share sheet opens so the person can still save it anywhere.
 */
export async function exportToFolder(fileName: string, json: string): Promise<string> {
  if (!isNative()) {
    browserDownload(fileName, json)
    return 'تم تنزيل الملف'
  }
  try {
    await KamioFiles.saveToDownloads({ name: fileName, data: utf8ToBase64(json), folder: EXPORT_FOLDER, mime: 'application/json' })
    return `تم الحفظ في: ${EXPORT_FOLDER_LABEL}`
  } catch {
    await shareTextFile(fileName, json, 'نسخة دفتر المبيعات')
    return 'اختر مكان الحفظ'
  }
}

/** Opens the share sheet for a backup file (WhatsApp, Drive, Bluetooth …); a download in the browser. */
export async function shareBackupFile(fileName: string, json: string): Promise<void> {
  if (!isNative()) return browserDownload(fileName, json)
  await shareTextFile(fileName, json, 'نسخة دفتر المبيعات')
}
