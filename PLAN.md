# دفتر المبيعات — Product roadmap

A simple, Arabic, right-to-left point-of-sale app for phones: sell, track customer debts, manage invoices and products, and ship it as an Android APK.

## Milestone 1 — Clickable product surface ✅
All screens built and interactive, using sample data from `src/lib/fixtures.ts` held in memory (`src/lib/store.tsx`).
- Login (app icon placeholder, Arabic-only username, 6-digit PIN)
- Home: four sections, today's summary, settings, dark/light toggle
- Sale: customer search, price levels 1/2/3, invoice menu (reprint/edit/delete), product search, barcode camera overlay, cart, fixed totals bar, confirm overlay (paid / not paid, discount, old/new balance, quick-add customer, confirm & print, WhatsApp share)
- Customers: list, full-page add form, detail page with debt/payment and transaction overlay (open invoice, voucher, send, print)
- Invoices: list with filters, animated + button for sale / purchase / order invoices
- Products: list with stock colours, product overlay with barcode, buy price, quantity, prices 1–3
- Settings: printer, backup (export/import JSON file works today), security (change PIN, fingerprint switch)

## Milestone 2 — On-device storage
- Store all data on the phone (IndexedDB via Dexie in the web build; Capacitor SQLite in the APK) so nothing is lost on reload.
- Replace the in-memory initial values in `store.tsx` with loads from storage; keep the `useStore()` API.
- Keep the PIN hashed, never in plain text; save the session so the app reopens without logging in again for a short period.
- Start with an empty database (with an optional "load sample data" button).

## Milestone 3 — Android APK
- Add Capacitor (`@capacitor/core`, `@capacitor/android`) with a static/SPA build of the app.
- Add the owner's app icon and splash screen (icon to be supplied).
- Native plugins: camera barcode scanning (ML Kit), biometric login (fingerprint), file system for backups, share sheet for WhatsApp.
- Build a signed release APK (GitHub Actions or local Android Studio) and document the steps.

## Milestone 4 — Printing
- Bluetooth thermal printer (ESC/POS) pairing from printer settings, 58/80 mm paper, Arabic text rendering as an image for printers without Arabic fonts.
- Auto-print after sale, reprint, payment vouchers.

## Milestone 5 — Backups
- Automatic daily local backup file on the device with retention (keep last N).
- Export to a file / share to Drive or WhatsApp; import with preview and confirmation.
- Backup includes every record: products, customers, invoices, payments, debts and settings.

## Milestone 6 — Business rules polish
- Convert an order invoice into a sale invoice; supplier accounts (debts to suppliers).
- Purchases that create new products directly from the purchase invoice.
- Currency and country code as settings (currently د.ج and +213 for WhatsApp links).
- Reports: daily/monthly sales, profit (sale price − buy price), top customers.
