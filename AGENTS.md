# AGENTS.md

## Project
**دفتر المبيعات** — a mobile-first, Arabic (RTL) point-of-sale app. Built on TanStack Start (React 19, TypeScript, Tailwind 4, shadcn/ui) and deployed to Netlify. The end goal is an Android APK (Capacitor). **Continue from [PLAN.md](PLAN.md)** — milestone 1 (all screens) is done; milestone 2 (on-device storage) is next.

## Architecture
- **No backend.** All data lives on the device by design (the owner wants local data + local backups). Don't add server routes for app data.
- `src/lib/store.tsx` — React context holding all state and actions (`useStore()`): products, customers, invoices, account entries (payments / manual debts), settings, session user, invoice being edited. Currently seeded in memory from `src/lib/fixtures.ts`. Milestone 2 replaces the initial values/setters with on-device persistence while keeping the hook API.
- `src/lib/types.ts` — domain types. `src/lib/format.ts` — money/date formatting, invoice math, `debtTone`, Arabic name regex. `src/lib/share.ts` — receipt printing (popup + `window.print`) and WhatsApp links.
- Customer balance = opening balance + remaining of each sale invoice + manual debts − payments (`customerBalance`). Orders don't affect balance or stock; sales reduce stock, purchases increase it. Editing/deleting an invoice reverts its stock effect first.

## Key directories
- `src/routes/` — `index.tsx` (login), `home.tsx`, `sale.tsx`, `customers.tsx`, `customers_.new.tsx`, `customers_.$customerId.tsx` (trailing `_` = not nested under the list), `invoices.tsx`, `products.tsx`, `settings.tsx`.
- `src/components/app/` — app components: `Screen` (phone-width container, header, `AppIcon` placeholder, `Pill`, `EmptyState`), `BarcodeScanner` (camera + `BarcodeDetector`, manual fallback), `QuickCustomerDialog`, `InvoiceDetailDialog`.
- `src/components/ui/` — shadcn/ui. Dialog/Sheet close buttons and the Switch were adjusted for RTL.

## Conventions
- All UI text in Arabic; `<html lang="ar" dir="rtl">`. Use logical Tailwind utilities (`ps-`, `pe-`, `start-`, `end-`, `text-start`) not left/right.
- Colour rule (owner requirement): neutral greys; `success` (green) = done/correct/paid, `danger` (red) = missing/late/error/debt, `warning` (orange) = uncertain/not ready. `info` (blue) only for the "+ add customer" button in the sale confirm overlay. Tokens are in `src/styles.css` (`bg-success`, `text-danger`, `bg-warning-soft`, …).
- Large touch targets (h-12 / h-14), large bold numbers with `.num` (tabular figures). Keep screens simple.
- Pass memoized callbacks to `BarcodeScanner.onDetected` (it's an effect dependency).
- Currency suffix (د.ج) and WhatsApp country code (+213) are assumptions — planned to become settings.
- Read browser-only APIs in effects/handlers, never during render (SSR).
