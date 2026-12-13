/**
 * Small helpers for running inside the Android app (Capacitor) versus a normal browser.
 * Native plugins are imported lazily so the web build and SSR never load them.
 */
import { Capacitor } from '@capacitor/core'

export const isNative = () => typeof window !== 'undefined' && Capacitor.isNativePlatform()

if (typeof window !== 'undefined' && Capacitor.isNativePlatform()) document.documentElement.classList.add('is-native')

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

/** Opens a link with the system (WhatsApp links go straight to the WhatsApp app). */
export async function openExternal(url: string) {
  if (isNative()) {
    const { AppLauncher } = await import('@capacitor/app-launcher')
    await AppLauncher.openUrl({ url })
  } else {
    window.open(url, '_blank')
  }
}

/** Hooks that only make sense on the phone: back button and status bar colour. */
export async function initNative(onDarkChange?: (cb: (dark: boolean) => void) => void) {
  if (!isNative()) return
  const [{ App }, { StatusBar, Style }] = await Promise.all([import('@capacitor/app'), import('@capacitor/status-bar')])
  await App.addListener('backButton', () => {
    const path = window.location.pathname
    if (path === '/' || path === '/home' || path === '') void App.exitApp()
    else window.history.back()
  })
  onDarkChange?.((dark) => {
    void StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light }).catch(() => {})
    void StatusBar.setBackgroundColor({ color: dark ? '#0a0a0a' : '#ffffff' }).catch(() => {})
  })
}
