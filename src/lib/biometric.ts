/** Fingerprint / device-biometric check (Android app only). */
import { isNative } from './native'

export async function biometricAvailable(): Promise<boolean> {
  if (!isNative()) return false
  try {
    const { BiometricAuth } = await import('@aparajita/capacitor-biometric-auth')
    const info = await BiometricAuth.checkBiometry()
    return info.isAvailable
  } catch {
    return false
  }
}

/** Resolves true only when the user passed the fingerprint check. Never throws. */
export async function biometricAuthenticate(reason: string): Promise<boolean> {
  if (!isNative()) return false
  try {
    const { BiometricAuth } = await import('@aparajita/capacitor-biometric-auth')
    await BiometricAuth.authenticate({
      reason,
      cancelTitle: 'إلغاء',
      allowDeviceCredential: false,
      androidTitle: 'دفتر المبيعات',
      androidSubtitle: reason,
      androidConfirmationRequired: false,
    })
    return true
  } catch {
    return false
  }
}
