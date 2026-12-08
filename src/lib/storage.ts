/**
 * Durable on-device storage.
 *
 * - Primary copy: localStorage (synchronous, lives in the app's private WebView data).
 * - Android app only: a second copy in a private file (`daftar/data.json`). If the WebView data is ever
 *   wiped but the file survives, the app restores itself from the file.
 * - Android app only: a daily automatic backup file, keeping the last 7.
 */
import { isNative } from './native'

export const STORAGE_KEY = 'daftar-almabiat-data'
const MIRROR = 'daftar/data.json'
const BACKUP_DIR = 'daftar/backups'
const KEEP_BACKUPS = 7

export function readLocal(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

export function writeLocal(json: string) {
  window.localStorage.setItem(STORAGE_KEY, json)
}

async function fs() {
  const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem')
  return { Filesystem, Directory, Encoding }
}

export async function readMirror(): Promise<string | null> {
  if (!isNative()) return null
  try {
    const { Filesystem, Directory, Encoding } = await fs()
    const r = await Filesystem.readFile({ path: MIRROR, directory: Directory.Data, encoding: Encoding.UTF8 })
    return typeof r.data === 'string' ? r.data : null
  } catch {
    return null
  }
}

export async function writeMirror(json: string) {
  if (!isNative()) return
  const { Filesystem, Directory, Encoding } = await fs()
  await Filesystem.writeFile({ path: MIRROR, directory: Directory.Data, encoding: Encoding.UTF8, data: json, recursive: true })
}

const dayKey = (d = new Date()) => d.toISOString().slice(0, 10)

/** Writes today's backup file if it does not exist yet, and prunes old ones. Returns true if a file was written. */
export async function writeDailyBackup(json: string): Promise<boolean> {
  if (!isNative()) return false
  const { Filesystem, Directory, Encoding } = await fs()
  const path = `${BACKUP_DIR}/backup-${dayKey()}.json`
  try {
    await Filesystem.stat({ path, directory: Directory.Data })
    return false
  } catch {
    /* not there yet */
  }
  await Filesystem.writeFile({ path, directory: Directory.Data, encoding: Encoding.UTF8, data: json, recursive: true })
  const { files } = await Filesystem.readdir({ path: BACKUP_DIR, directory: Directory.Data })
  const names = files.map((f) => f.name).filter((n) => /^backup-\d{4}-\d{2}-\d{2}\.json$/.test(n)).sort()
  for (const old of names.slice(0, Math.max(0, names.length - KEEP_BACKUPS))) {
    await Filesystem.deleteFile({ path: `${BACKUP_DIR}/${old}`, directory: Directory.Data }).catch(() => {})
  }
  return true
}

/** Saves a text file to the app cache and opens the Android share sheet (Drive, WhatsApp, Files …). */
export async function shareTextFile(fileName: string, text: string, title: string) {
  const { Filesystem, Directory, Encoding } = await fs()
  const { Share } = await import('@capacitor/share')
  const { uri } = await Filesystem.writeFile({ path: fileName, directory: Directory.Cache, encoding: Encoding.UTF8, data: text })
  await Share.share({ title, dialogTitle: title, url: uri })
}
