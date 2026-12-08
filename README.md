# دفتر المبيعات

A simple sales (point-of-sale) app for phones, fully in Arabic and right-to-left. It covers selling with three price levels, customer accounts and debts, sale / purchase / order invoices, products with barcodes, receipt printing and WhatsApp sharing, dark mode and backups.

The interface follows a strict colour rule: neutral greys everywhere, **green** for done / correct / paid, **red** for missing / late / errors / debt, **orange** for uncertain / not ready.

## Status
Data is saved on the device (survives closing the app and reloads). The PIN is stored only as a salted hash. The Android app adds fingerprint login, camera barcode scanning, Bluetooth thermal printing and file backups. First-run PIN: `123456` (change it in Settings).

## Tech
- TanStack Start + React 19, TypeScript
- Tailwind CSS 4 with shadcn/ui (Radix) components, Cairo Arabic font
- lucide-react icons, sonner toasts
- Deployed on Netlify; APK packaging planned with Capacitor

## Run locally
```bash
pnpm install
pnpm dev          # http://localhost:3000
# or with Netlify emulation
netlify dev
```

## Android APK
Needs JDK 21 and the Android SDK (Android Studio), or just use GitHub Actions.
```bash
pnpm install
BUILD_TARGET=android pnpm build   # static build into dist/client
npx cap sync android              # copy it into the Android project
cd android && ./gradlew assembleDebug
# -> android/app/build/outputs/apk/debug/app-debug.apk
```
GitHub: push the project, open Actions > "Build Android APK" > Run workflow, then download the APK artifact.

Replace the app icon: put a 1024px `assets/icon-only.png` and run `npx @capacitor/assets generate --android`.

**Printer:** pair the printer in Android Bluetooth settings first, then Settings > Printer > search. Arabic is printed as an image (58 mm = 384 dots, 80 mm = 576 dots). Untested on real hardware.

## Roadmap
1. ✅ Clickable product surface (all screens)
2. On-device storage
3. Android APK (Capacitor), app icon, native camera scanning and fingerprint
4. Bluetooth thermal printing
5. Automatic local backups, export/import
6. Business-rule polish and reports
