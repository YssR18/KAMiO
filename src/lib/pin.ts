/** PIN hashing: the 6-digit PIN is never stored in plain text. PBKDF2-SHA256 with a random salt. */
const ITERATIONS = 150_000

const toHex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
const fromHex = (hex: string) => new Uint8Array((hex.match(/../g) ?? []).map((h) => parseInt(h, 16)))

export function newSalt() {
  return toHex(crypto.getRandomValues(new Uint8Array(16)).buffer as ArrayBuffer)
}

export async function hashPin(pin: string, salt: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: fromHex(salt) as BufferSource, iterations: ITERATIONS },
    key,
    256,
  )
  return toHex(bits)
}

export async function makePinRecord(pin: string) {
  const pinSalt = newSalt()
  return { pinSalt, pinHash: await hashPin(pin, pinSalt) }
}

export async function checkPin(pin: string, rec: { pinSalt: string; pinHash: string }) {
  return (await hashPin(pin, rec.pinSalt)) === rec.pinHash
}
