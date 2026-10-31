# Implementation & Verification Plan: Custom-Item Price Builder & Quotes

## 1. Architecture & Impact Plan
1. **Pricing Settings (`settings/priceBuilder` in Firestore & `StudioSettingsHub.tsx`)**
   - Create `/src/lib/priceBuilder.ts` defining `PriceBuilderConfig`, `PriceBuilderBagStyle`, `PriceBuilderAddOn`, `PriceBuilderBreakdown`, and `StudioQuote`, along with pure calculation helpers (`calculatePriceBuilderBreakdown`, `formatQuoteShareText`).
   - Seed default bag styles (`Sam Clutch` $80, `Ella B` $80, `Chelsea` $80, `Chelsea Mini` $60, `Chelsea Double` $180, plus any catalog styles) and the starter add-ons list (`braided handle` +$15 flat, and blank prices for `premium yarn`, `gold hardware`, `hard bottom`, `leatherette bottom`, `fringe`, `strap`), plus optional `rushFee` and `customDesignFee`.
   - Add `GET /api/config/price-builder` and admin-protected `POST /api/config/price-builder` in `/server.ts` persisted to Firestore (`settings/priceBuilder`).
   - Add a **Pricing & Add-Ons** tab in `/src/StudioSettingsHub.tsx` so the admin can edit base prices, add new bag styles, edit add-ons (name, price or blank, flat `$` vs `% of base`), and set optional rush and custom-design fees.

2. **Custom-Item Price Builder (`/src/components/CustomPriceBuilder.tsx`, Manual Order Form & Quotes Tab)**
   - Build a reusable `CustomPriceBuilder` component used both inside the **Manual Order Form** (`StudioWorkspace.tsx`) and as its own **Quotes & Price Builder** admin tab.
   - Supports picking a bag style, checking add-ons, picking yarn/color (automatically formatting as `"premium <color> yarn"` when `premium yarn` is checked or a premium yarn is selected), toggling rush/custom-design fees, and adding notes.
   - Displays a live itemized breakdown (base price, each add-on, fees, and total), an optional **Final Price Override** with a **required reason**, and **Deposit Due** computed from `"Default Deposit (%)"` (editable per order/quote).
   - Provides **"Create order"** (saves order with itemized price, deposit due, initial payments list, and activity log entries) and **"Save as quote"** buttons.

3. **Quotes Management, Conversion, Invoice & Activity Log**
   - Add admin-only endpoints in `/server.ts`: `GET /api/quotes`, `POST /api/quotes`, `PUT /api/quotes/:id`, `DELETE /api/quotes/:id`, and `POST /api/quotes/:id/convert-to-order` backed by Firestore collection `quotes`.
   - Quotes list supports statuses `draft`, `sent`, `accepted`, and `expired`, **"Copy quote"** (clean text and shareable link, never emailing automatically), and **"Convert to order"** (turns an accepted quote into an order in Firestore with `depositOwed` set and the Square deposit payment link ready).
   - Update `PrintableOrderInvoiceModal.tsx` (`buildPrintableOrderInvoiceData` and `generateOrderInvoicePdfBytes`) so invoices and receipts render the itemized base price, add-ons, fees, and any price override.
   - Log quote conversions and price overrides in the order's immutable `activityLog`.

## 2. Verification & Test Plan
- Build a **Sam Clutch** ($80 base) with a **braided handle** (+$15) and verify the live itemized total is **$95.00**.
- Test overriding the final price (with a required reason) and saving as a quote.
- Convert the accepted quote into an order via `POST /api/quotes/:id/convert-to-order` with a live Square sandbox deposit payment link ready.
- Confirm the order's deposit due, `amountPaid`, `balanceDue`, printable invoice (showing itemized add-ons), and `activityLog` entries (quote conversion + price override) are accurate, then clean up temporary test records.
