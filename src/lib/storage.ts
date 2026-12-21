/**
 * Durable on-device storage.
 *
 * - Primary copy: localStorage (synchronous, lives in the app's private WebView data).
 * - Android app only: a second copy in a private file (`daftar/data.json`). If the WebView data is ever
 *   wiped but the file survives, the app restores itself from the file.
 * Backup copies (automatic, manual, exported) live in `backups.ts`.
 */
import { isNative } from './native'

export const STORAGE_KEY = 'daftar-almabiat-data'
const MIRROR = 'daftar/data.json'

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

/** Saves a text file to the app cache and opens the Android share sheet (Drive, WhatsApp, Files …). */
export async function shareTextFile(fileName: string, text: string, title: string) {
  const { Filesystem, Directory, Encoding } = await fs()
  const { Share } = await import('@capacitor/share')
  const { uri } = await Filesystem.writeFile({ path: fileName, directory: Directory.Cache, encoding: Encoding.UTF8, data: text })
  await Share.share({ title, dialogTitle: title, url: uri })
}
