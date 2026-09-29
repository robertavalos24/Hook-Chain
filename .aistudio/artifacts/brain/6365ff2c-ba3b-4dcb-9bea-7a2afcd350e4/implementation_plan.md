# Atelier Materials & Ready-Made Bags Inventory Architecture

Empower the Hook & Chain atelier with full editing capabilities for raw materials, provide complete name and price controls for ready-made artisan bags, and cleanly decouple finished bag inventory from raw supplies.

## User Review & Critical Decisions

> [!IMPORTANT]
> The following architectural decisions were confirmed based on your clarifications:

- **Confirmed Decision 1 (Materials Editing)**: Raw materials will feature a full **Edit Modal** accessible directly from each row in the materials matrix to adjust material name, category, brand, unit COGS, retail surcharge, current stock, colorway, hex, and supplier link.
- **Confirmed Decision 2 (Catalog Decoupling)**: Finished ready-made bags will be **strictly separated** from the Raw Materials catalog. The Raw Materials Matrix will focus exclusively on raw craft supplies (Yarn, Hardware, Lining, Notions, Tags), eliminating clutter and artificial $0.00 COGS rows.
- **Confirmed Decision 3 (Ready-Made Bag Editing & Inventory)**: Each ready-made bag card in the "Ready-Made Items" tab will feature an **Edit Piece** button allowing instant updates to Bag Name, Retail Price ($), In-Stock Quantity, Photo URL, and Silhouette specs, syncing immediately with Firestore.

---

## 1. Overview & Core Concept

### What It Delivers
1. **Raw Material Editing Modal**: Full-featured editing for any yarn skein, hardware buckle, lining, or notion in the atelier. Click the new "Edit" action button on any row to modify cost, surcharge, stock, or color.
2. **Decoupled Materials vs. Finished Pieces**: Filters the Raw Materials catalog so only genuine supplies appear. Ready-made bags are cleanly routed and managed exclusively in their dedicated **Ready-Made Items** tab.
3. **Ready-Made Bag Name, Price & Inventory Editor**: Provides an **Edit Piece** dialog on every ready-made bag card. The artisan can fine-tune names (e.g., *"The Sam Clutch - Emerald Velvet"*), adjust retail price (e.g., from `$80` to `$95`), update stock, and replace photos without having to rebuild the item from scratch.
4. **Transparent Inventory & Creation Guide**: Clarifies and reinforces the end-to-end flow for building ready-made pieces using the integrated **"Build Ready-Made Item"** button, showing where inventory is tracked across the atelier, online boutique, and in-person POS register.

### Primary User Persona
The Hook & Chain artisan and studio manager in Dallas, TX, managing material margins, updating supplier costs, packaging 1-of-1 ready-to-ship bags, and setting market prices.

---

## 2. User Experience & Visual Design

### Key User Flows

#### Flow A: Editing a Raw Material Item
1. Artisan navigates to **Materials & Stock** tab (`#admin/materials`).
2. Only true raw supplies (Yarn, Hardware, Accessories, Fabric, Tags) appear in the table.
3. Each row has an **Edit** button (pencil icon) next to the Delete button.
4. Clicking opens the **Edit Material Modal**:
   - Fields: Material Name, Category (dropdown), Brand, Colorway Name, Hex Code color picker preview, Unit Cost (COGS), Retail Surcharge, Current Stock, Unit (skein, pcs, yards), Supplier URL.
5. Saving updates Firestore and updates the live unit cost, margin calculations, and low-stock alerts immediately.

#### Flow B: Editing a Ready-Made Bag's Name, Price & Stock
1. Artisan navigates to **Ready-Made Items** tab (`#admin/ready-made`).
2. Every bag card displays the photo, active/phased status, current stock count, base model, and retail price.
3. Next to "Phase Out", "Donate", and "Delete", a prominent **Edit Piece** button is available.
4. Clicking opens the **Edit Ready-Made Bag Modal**:
   - Fields: Bag Name, Base Silhouette (Sam Clutch, Chelsea, etc.), Colorway, Retail Price ($), Current In-Stock Count, Photo URL (with preview), and Description/Notes.
5. Saving immediately updates Firestore, the in-memory store, the online customer Boutique catalog, and the live POS Register.

#### Flow C: Building a Ready-Made Bag & Tracking Inventory
1. In the **Ready-Made Items** tab, click **"Build Ready-Made Item"**.
2. Select the base recipe (e.g., Sam Clutch), choose the yarn colorway and hardware finish from current studio stock.
3. Set the initial stock and retail price.
4. Creation atomically records the piece into the catalog and deducts raw material units (skeins, rings) from current inventory.

### Visual Styling & Studio Tokens
- **Palette**: Warm Sand background (`#FAF8F5`), Crisp White cards (`#FFFFFF`), Studio Charcoal typography (`#1C1917`), and Deep Peacock Teal accents (`#008080`).
- **Modals**: Smooth backdrop blur (`backdrop-blur-sm bg-stone-900/40`), rounded-2xl panels with hairline borders (`border border-stone-200`), tactile primary buttons with 200ms ease transitions.
- **Numbers & Prices**: Enforce `font-mono tabular-nums` for precise alignment of dollar amounts, stock counts, and margins.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1: Segregating Catalog Queries in Memory & Storage**
  - *Chosen Approach*: Enforce a strict helper `isRawMaterial(m)` that filters out any item where `isReadyMade === true` or category is `'Ready-Made Items'` or `'Ready-Made Bags'`.
  - *Why*: Existing ready-made pieces in Firestore were tagged under `category: 'Ready-Made Items'`. Filtering them out of the Materials Matrix immediately clears the 17 duplicate bag rows from the raw supplies table without deleting them from the studio inventory.
- **Decision 2: Modal Editing vs. Table Inline Inputs**
  - *Chosen Approach*: Dedicated modal dialogs for both Materials and Ready-Made Bags.
  - *Why*: Editing names, colors, brands, supplier links, and surcharge formulas requires clean validation, error boundaries, and visual feedback that clutter dense table layouts when done purely inline.
- **Decision 3: Universal Price & Name Consistency Across Channels**
  - *Chosen Approach*: Ensure both `name`, `retailPrice`, `price`, and `stock` fields are synchronized when updated so the POS Register, Public Boutique, and Studio Admin reflect identical numbers.

---

## 4. Technical Architecture & Data Strategy

```
┌────────────────────────────────────────────────────────────────────────┐
│                        Studio Workspace State                          │
│                                                                        │
│   Firestore "materials" Collection (53 items)                          │
│     ├── 36 Raw Supplies (Yarn, Hardware, Lining, Tags)                 │
│     └── 17 Ready-Made Finished Bags (Sam Clutches, Chelseas)           │
└───────────────────┬────────────────────────────────┬───────────────────┘
                    │                                │
                    ▼                                ▼
       isRawMaterial() filter              isReadyMadeBag() filter
                    │                                │
                    ▼                                ▼
┌─────────────────────────────────────┐  ┌───────────────────────────────┐
│     Tab 3: Raw Materials Matrix     │  │   Tab 5: Ready-Made Catalog   │
│  - Yarn, Hardware, Linings only     │  │  - Finished artisan bags      │
│  - COGS & Surcharge calculation     │  │  - Retail pricing ($)         │
│  - Current Stock count              │  │  - In-stock inventory counts  │
│  - [NEW] Edit Material Modal        │  │  - [NEW] Edit Bag Modal       │
│  - Add New Material Modal           │  │  - Build Ready-Made Modal     │
└─────────────────────────────────────┘  └───────────────────────────────┘
```

### Component Structure
- `src/components/EditMaterialModal.tsx`: Reusable modal for updating any raw material entity.
- `src/components/EditReadyMadeBagModal.tsx`: Reusable modal for updating bag name, price, stock, and photos.
- `src/pages/StudioWorkspace.tsx`:
  - Update `filteredMaterials` to strictly exclude ready-made bags (`!isReadyMadeBag(m)`).
  - Add `EditMaterialModal` mount and trigger handler.
  - Add `EditReadyMadeBagModal` mount and trigger handler on ready-made bag cards.
  - Update `updateFirestoreMaterial` and `syncServerEntity` calls to persist changes cleanly to Firestore and Express store.

---

## 5. Verification & Testing Plan

1. **Raw Materials Table Audit**:
   - Verify that the 17 ready-made bags no longer appear in Tab 3 (Raw Materials & Hardware Catalog).
   - Verify that the category filter dropdown only contains actual supply categories (Yarn, Hardware, Accessories, Lining & Fabric, Tags).
2. **Material Edit Verification**:
   - Click "Edit" on a material (e.g. T-Shirt Yarn or Ring Hardware).
   - Change the name, unit COGS, retail surcharge, or stock.
   - Confirm immediate UI update and verify persistence in Firestore.
3. **Ready-Made Bags Audit & Edit Verification**:
   - Navigate to Tab 5 (Ready-Made Items).
   - Confirm all 17 ready-made bags are listed with their photos, names, and retail prices.
   - Click "Edit Piece" on a bag, update its name and price (e.g. from $80 to $90).
   - Confirm that the updated price and name reflect immediately in the card, in the Public Boutique, and in the POS Register.
4. **Build & Typecheck**:
   - Run `lint_applet` (`tsc --noEmit`) and `compile_applet` (`npm run build`) to ensure 100% build integrity.
