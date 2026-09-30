# Implementation Plan: Ready-Made Catalog Bag Selector for Donations

## User Requirements & Clarifications
1. **Searchable Visual Selector**: In the "Log Charitable Bag Donation" modal, replace the static generic pills with an interactive, searchable visual catalog of all 18+ actual Ready-Made pieces from the atelier (displaying bag photo thumbnails, model name, color, on-hand stock, and retail value).
2. **Automatic Inventory Decrement**: When donating an active ready-made bag, automatically decrement its stock count in the atelier's Ready-Made inventory and Firestore `materials` collection by the donated quantity, while also supporting zero-stock pieces as historical tax logs.

---

## Proposed Architecture & Changes

### 1. `src/components/BookkeepingLedger.tsx`
- **Ready-Made Bags Integration**: Filter `materials` using `isReadyMadeBag` to extract authentic ready-made pieces.
- **Searchable Visual Bag Selector Component**:
  - Add search bar (`Search ready-made bags by name, model, or color...`).
  - Render an atelier grid of bag cards showing:
    - High-res bag thumbnail photo (or slow-fashion atelier gift icon if no photo).
    - Bag name and model (e.g., *The Sam Clutch - Light Pink*, *Chelsea Purse - Blue*).
    - Real-time stock status badge: Emerald `In Stock: X` for available pieces, or Amber `0 in stock (Historical Log)` for past creations.
    - Fair Market Price tag (e.g. `$110.00`).
  - Option to switch to "Custom / Uncataloged Piece" if donating a unique artisan bag not currently in the Ready-Made catalog.
- **Auto-Fill & Quantity Clamping**: Selecting a bag automatically populates:
  - Bag/Piece Name
  - Fair Market Valuation ($)
  - Selected Bag ID reference
  - Max available quantity guidance (with safety warning if selecting more than on-hand stock).

### 2. `src/pages/StudioWorkspace.tsx` & Backend Inventory Sync
- **Stock Decrement Pipeline**:
  - Pass a handler or callback `onDonateReadyMadeBag(bagId: string, quantity: number, eventName: string, retailValue: number)` to `BookkeepingLedger`.
  - When a ready-made bag is selected and saved:
    - Atomically call `/api/donate-ready-made` or update the bag document in Firestore `materials` (`stock = Math.max(0, stock - quantity)`).
    - Decrement local `materials` state so the **Ready-To-Ship** tab and boutique inventory immediately reflect the reduction.
    - Save the bookkeeping record under `category: 'donation'` with reference to the ready-made item ID.

---

## Verification & Test Plan
1. **Visual Catalog Test**:
   - Open Bookkeeping Ledger -> Donations tab -> Click **"+ Log Bag Donation"**.
   - Verify the searchable visual selector renders all ready-made bags with thumbnail images, stock badges, and prices.
   - Search for specific bags (e.g. "Purple", "Chelsea", "Leopard") and verify instant search filtering.
2. **Auto-Fill & Custom Toggle**:
   - Click a bag card; confirm the name, retail price ($110 / $125), and valuation are automatically populated.
   - Test toggling to "Custom / Uncataloged Piece" to verify manual write-ins still work seamlessly.
3. **Inventory Decrement & Ledger Persistence Test**:
   - Record a donation of 1x piece for an in-stock bag (e.g. "Sam Clutch - Purple" which currently has 1 in stock).
   - Verify the donation entry appears immediately in the **Donations** tab.
   - Switch to the **Ready-Made Items** tab and verify the bag's stock is decremented from 1 to 0.
   - Verify no negative inventory crashes occur for historical 0-stock pieces.
4. **Build & Lint Verification**:
   - Run `lint_applet` and `compile_applet` to ensure zero type errors.
