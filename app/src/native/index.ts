import { hashPin, makePinRecord, checkPin } from './pin'
import { biometricAvailable, biometricAuthenticate } from './biometric'
import { isNative, initNative } from './native'
import { readMirror, writeMirror, dailyBackup, shareFile } from './storage'
import { findPrinters, printLines } from './printer'
;(window as any).Native = {
  isNative: isNative(), makePinRecord, checkPin, hashPin,
  biometricAvailable, biometricAuthenticate, initNative,
  readMirror, writeMirror, dailyBackup, shareFile, findPrinters, printLines,
}
import { Capacitor } from '@capacitor/core'
const NN = (window as any).Native
NN.onBack = async (cb: () => void) => { if (!Capacitor.isNativePlatform()) return; const { App } = await import('@capacitor/app'); await App.addListener('backButton', () => cb()) }
NN.exitApp = async () => { const { App } = await import('@capacitor/app'); await App.exitApp() }
NN.setStatusBar = async (dark: boolean) => { if (!Capacitor.isNativePlatform()) return; const { StatusBar, Style } = await import('@capacitor/status-bar'); await StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light }).catch(() => {}); await StatusBar.setBackgroundColor({ color: dark ? '#0f172a' : '#e0e0e0' }).catch(() => {}) }
NN.openExternal = async (url: string) => { if (Capacitor.isNativePlatform()) { const { AppLauncher } = await import('@capacitor/app-launcher'); await AppLauncher.openUrl({ url }) } else window.open(url, '_blank') }
