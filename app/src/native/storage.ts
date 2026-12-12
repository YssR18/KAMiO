import { isNative } from './native'
const MIRROR = 'kamio/data.json'
const BACKUP_DIR = 'kamio/backups'
const KEEP = 7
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
  } catch { return null }
}
export async function writeMirror(json: string) {
  if (!isNative()) return
  const { Filesystem, Directory, Encoding } = await fs()
  await Filesystem.writeFile({ path: MIRROR, directory: Directory.Data, encoding: Encoding.UTF8, data: json, recursive: true })
}
const day = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
export async function dailyBackup(json: string): Promise<boolean> {
  if (!isNative()) return false
  const { Filesystem, Directory, Encoding } = await fs()
  const path = `${BACKUP_DIR}/backup-${day()}.json`
  try { await Filesystem.stat({ path, directory: Directory.Data }); return false } catch {}
  await Filesystem.writeFile({ path, directory: Directory.Data, encoding: Encoding.UTF8, data: json, recursive: true })
  const { files } = await Filesystem.readdir({ path: BACKUP_DIR, directory: Directory.Data })
  const names = files.map((f) => f.name).filter((n) => /^backup-\d{4}-\d{2}-\d{2}\.json$/.test(n)).sort()
  for (const old of names.slice(0, Math.max(0, names.length - KEEP))) await Filesystem.deleteFile({ path: `${BACKUP_DIR}/${old}`, directory: Directory.Data }).catch(() => {})
  return true
}
export async function shareFile(fileName: string, text: string, title: string) {
  const { Filesystem, Directory, Encoding } = await fs()
  const { Share } = await import('@capacitor/share')
  const { uri } = await Filesystem.writeFile({ path: fileName, directory: Directory.Cache, encoding: Encoding.UTF8, data: text })
  await Share.share({ title, dialogTitle: title, url: uri })
}
