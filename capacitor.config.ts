import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.daftar.almabiat',
  appName: 'دفتر المبيعات',
  webDir: 'dist/client',
  android: {
    // The app reads no remote content; keep the WebView locked down.
    allowMixedContent: false,
  },
}

export default config
