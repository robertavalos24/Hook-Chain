import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import ReactDOM from "react-dom/client";
import { createPortal } from "react-dom";
import { initializeSquarePayments } from "./utils/squarePayment";
import { optimizeCloudinaryUrl } from "./utils/cloudinary";
import {
  ArrowLeft,
  Check,
  CreditCard,
  Eye,
  EyeOff,
  Link2,
  Loader2,
  Minus,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Smartphone,
  Store,
  TriangleAlert,
  Wrench,
  X
} from "lucide-react";
import {
  runDeepLinkDiagnostics,
  buildSquareIosDeepLink,
  buildSquareAndroidDeepLink,
  triggerTopLevelDeepLink,
  DeepLinkDiagnosticReport
} from "./utils/squareDeepLinkDiagnostics";
import {
  subscribeToMarkets,
  addFirestoreMarket,
  isReadyMadeBag,
  StudioMarket
} from "./lib/firebase";
import {
  isDonatedReadyMadePiece,
  isPhasedOutReadyMadePiece,
  readyMadePieceStock
} from "./lib/readyMadeStock";
import { useBodyScrollLock } from "./lib/useBodyScrollLock";
import { leatherRegisterBag } from "./lib/leatherPieces";
import { MATERIAL_FILTERS, type MaterialFilter } from "./lib/saleMaterial";
import { readReply } from "./lib/studioSave";
import { dallasToday, pickRegisterMarket, sortStudioMarkets } from "./lib/publicMarkets";
import {
  LAST_SALE_KEY,
  PENDING_SALE_KEY,
  SOLD_STOCK_HOLD_MS,
  type BagEdit,
  type LastSale,
  type PendingSale,
  applyRegisterEdits,
  bagPrice,
  bagStock,
  changeBagInSale,
  changeLineQuantity,
  followBagList,
  holdSoldStock,
  isCustomPiece,
  isSaleFinishedElsewhere,
  listInWords,
  mayHaveChargedCard,
  paidMessage,
  pendingSaleDiscount,
  pendingSaleMode,
  pendingSaleRecord,
  placeName,
  registerBagList,
  readLastSale,
  readPendingSale,
  readSquareReturn,
  saleCountLabel,
  saleErrorInWords,
  payLinkReason,
  saleTotals,
  soldLines,
  soldOutCount,
  splitBagName,
  squareErrorInWords,
  stockAfterSale,
  toggleBagInSale,
  unmatchedPaidReturnMessage,
  visibleBags
} from "./lib/registerSale";

// The studio's bag mark
export const ArtisanBagIcon = ({ className = "w-5 h-5", size = 20 }: { className?: string; size?: number }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M6 9V5a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v4" />
    <path d="M3 9h18l-1.5 12a2 2 0 0 1-2 2H6.5a2 2 0 0 1-2-2L3 9z" />
    <path d="M10 13a2 2 0 0 0 4 0" />
  </svg>
);

export interface BagItem {
  id: string;
  name: string;
  price: number;
  retailPrice: number;
  stock: number;
  Current_Stock?: number;
  isCustom?: boolean;
  imageUrl?: string;
  category?: string;
  description?: string;
  /** Set on leather bags, which are kept apart from the crochet ones. */
  material?: "leather";
  /** Why a bag that isn't sold can't be sold, for example "On hold". */
  unavailableLabel?: string;
}

export interface CartItem {
  item: BagItem;
  quantity: number;
}

// Robust mapping utility that normalizes Firestore document fields to BagItem properties
export const mapFirestoreBagToItem = (b: any): BagItem => {
  // 1. Identify Bag Name
  const name = String(b.name || b.Name || b.bagName || b.bag_name || b.title || b.Title || "Artisan Bag").trim();

  // 2. Identify Image URL across possible gallery / variations / overrides
  const imageUrl = b.imageUrl || b.image || b.img || b.photoUrl || b.photo || b.coverImageOverride ||
    (Array.isArray(b.galleryImages) && b.galleryImages.length > 0 ? b.galleryImages[0] : undefined) ||
    (b.variationPhotos && typeof b.variationPhotos === 'object' ? Object.values(b.variationPhotos)[0] as string : undefined);

  // 3. Robust Price Mapping (e.g., ensure retailPrice maps to price / retailPrice)
  const rawPrice =
    b.retailPrice ??
    b.price ??
    b.retail_price ??
    b.Retail_Price ??
    b.Price ??
    b.RetailPrice ??
    b.salePrice ??
    b.sale_price ??
    b.SalePrice ??
    (Number(b.retailSurcharge) > 0 ? Number(b.retailSurcharge) : undefined) ??
    (Number(b.RetailSurcharge) > 0 ? Number(b.RetailSurcharge) : undefined) ??
    (Number(b.unitCost) > 0 ? Number(b.unitCost) : undefined) ??
    (Number(b.UnitCost) > 0 ? Number(b.UnitCost) : undefined) ??
    b.surcharge ??
    b.cost ??
    b.amount ??
    0;

  let parsedPrice = 0;
  if (typeof rawPrice === 'number') {
    parsedPrice = Number.isFinite(rawPrice) ? rawPrice : 0;
  } else if (rawPrice !== undefined && rawPrice !== null) {
    const cleanNum = parseFloat(String(rawPrice).replace(/[^0-9.]/g, ''));
    parsedPrice = !isNaN(cleanNum) ? cleanNum : 0;
  }

  // Same count the desk uses: a positive `stock` wins over a zero Current_Stock placeholder.
  const parsedStock = readyMadePieceStock(b);

  return {
    id: String(b.id || `bag_${Math.random().toString(36).substring(2, 9)}`),
    name,
    imageUrl: imageUrl ? String(imageUrl) : undefined,
    price: parsedPrice,
    retailPrice: parsedPrice,
    stock: parsedStock,
    Current_Stock: parsedStock,
    category: b.category,
    description: b.description,
    isCustom: !!b.isCustom
  };
};

export interface StudioRemoteInvoiceProps {
  cartData: {
    cartItems: any[];
    totalAmount: number;
    customerDetails: {
      name: string;
      email: string;
    };
    orderType: string;
    notes?: string;
  };
  /** The register's own notice. `sticky` keeps it on screen until it is dismissed. */
  showToast: (msg: string, sticky?: boolean) => void;
}

/** "Customer not here?": makes a pay link to text or email. The order is saved as waiting for payment. */
export const StudioRemoteInvoice: React.FC<StudioRemoteInvoiceProps> = ({ cartData, showToast }) => {
  const [isGenerating, setIsGenerating] = useState(false);
  const [paymentLink, setPaymentLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const generateSquareLink = async () => {
    if (!cartData.totalAmount || cartData.totalAmount <= 0) {
      showToast("Add a bag before making a pay link.");
      return;
    }
    setIsGenerating(true);
    try {
      const reply = await readReply(
        fetch('/api/square/create-payment-link', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(cartData),
        })
      );
      if (reply.ok && reply.body?.url) {
        setPaymentLink(reply.body.url);
        showToast("Pay link made. The order is saved as waiting for payment.");
        return;
      }
      // A link that was not made stays on screen until dismissed, so it is not missed mid-sale.
      showToast(`The pay link could not be made. ${payLinkReason(reply)}`, true);
    } finally {
      setIsGenerating(false);
    }
  };

  const copyToClipboard = () => {
    if (paymentLink) {
      navigator.clipboard?.writeText(paymentLink);
      setCopied(true);
      showToast("Link copied.");
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div>
      <p>
        Makes a link you can text or email. The order is saved as waiting for payment. When it is paid, mark the
        bags sold out under Ready-made bags.
      </p>
      {!paymentLink ? (
        <div className="reg-panel-btns">
          <button
            type="button"
            className="reg-second"
            onClick={generateSquareLink}
            disabled={isGenerating || cartData.totalAmount <= 0}
          >
            {isGenerating ? "Making the link…" : "Make a pay link to send"}
          </button>
        </div>
      ) : (
        <div className="reg-panel-btns">
          <div className="reg-linkrow">
            <input
              type="text"
              readOnly
              value={paymentLink}
              aria-label="Pay link"
              className="reg-field"
              onFocus={(e) => e.currentTarget.select()}
            />
            <button type="button" className="reg-second" onClick={copyToClipboard}>
              {copied ? <Check size={16} /> : null}
              <span>{copied ? "Copied" : "Copy"}</span>
            </button>
          </div>
          <button type="button" className="reg-quiet reg-quiet--row" onClick={() => setPaymentLink(null)}>
            Make a new link
          </button>
        </div>
      )}
    </div>
  );
};

function sellableRegisterBags(list: any[]): any[] {
  return (list || []).filter((item) =>
    isReadyMadeBag(item) &&
    !isDonatedReadyMadePiece(item) &&
    !isPhasedOutReadyMadePiece(item)
  );
}

/** The bags the shop has as sold out: shown greyed when asked for, never sellable. */
function soldOutRegisterBags(list: any[]): any[] {
  return (list || []).filter((item) =>
    isReadyMadeBag(item) &&
    !isDonatedReadyMadePiece(item) &&
    isPhasedOutReadyMadePiece(item)
  );
}

const NO_BAGS: any[] = [];
const DISCOUNT_STEPS = [5, 10, 15, 20];

type Tender = "app_switch" | "square_link" | "card";

type PaidScreen =
  | { status: "saving"; total: number }
  | { status: "saved"; total: number; message: string }
  | { status: "failed"; total: number; reason: string; sale: PendingSale };

const money = (amount: number) => `$${(Number(amount) || 0).toFixed(2)}`;
const tilePrice = (amount: number) => (Number.isInteger(amount) ? `$${amount}` : money(amount));
const lineAmount = (line: CartItem) => (Math.round(bagPrice(line.item) * 100) * line.quantity) / 100;
const tilePhoto = (url?: string) => {
  if (!url) return "";
  return url.includes("res.cloudinary.com") ? optimizeCloudinaryUrl(url, "f_auto,q_auto,c_limit,w_640") : url;
};

const readStored = (key: string): string | null => {
  try {
    return window.localStorage.getItem(key);
  } catch (_) {
    return null;
  }
};
const writeStored = (key: string, value: string): boolean => {
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch (_) {
    return false;
  }
};
const clearStored = (key: string) => {
  try {
    window.localStorage.removeItem(key);
  } catch (_) {}
};

/**
 * The in-person register: a full-screen selling mode over the admin.
 * Tap a bag to put it in the sale, tap Charge, pick how they're paying.
 * The sale rules live in lib/registerSale.ts; this file is the screen and the calls to Square.
 */
export const MarketsRegisterManager: React.FC<{
  onExit?: () => void;
  /** Kept for the stand-alone launcher below; the register always opens over the whole screen. */
  isModal?: boolean;
  catalogMaterials?: any[];
  activeReadyMadeBags?: any[];
  /** The admin's own "Sold out" group, for the "Show sold-out bags" link. */
  soldOutReadyMadeBags?: any[];
  /** Fetches the bags afresh. Called after every saved sale and by "Refresh bags". */
  onRefreshBags?: () => void | Promise<void>;
  /** The market to start on, when the register was opened from that market's card. */
  startMarket?: { id: string; name: string } | null;
}> = ({
  onExit,
  catalogMaterials = NO_BAGS,
  activeReadyMadeBags = NO_BAGS,
  soldOutReadyMadeBags = NO_BAGS,
  onRefreshBags,
  startMarket = null
}) => {
  // Where you're selling: at a market, or at the studio
  const [registerMode, setRegisterMode] = useState<"market" | "studio">("market");
  const [marketName, setMarketName] = useState<string>(startMarket?.name || "Dallas Atelier Market");
  const [marketId, setMarketId] = useState<string>(startMarket?.id || "market-local");
  const [markets, setMarkets] = useState<StudioMarket[]>([]);
  // The picker lists today's market first, then what is coming up, then what is over.
  const marketsInOrder = useMemo(() => sortStudioMarkets(markets), [markets]);

  // "New market" sheet
  const [isQuickAddMarketOpen, setIsQuickAddMarketOpen] = useState(false);
  const [quickMarketName, setQuickMarketName] = useState("");
  const [quickMarketLocation, setQuickMarketLocation] = useState("");
  const [isSavingQuickMarket, setIsSavingQuickMarket] = useState(false);

  // Bags and the sale. The tiles show the shop's list with this register's own changes laid over it.
  const [shopBags, setShopBags] = useState<BagItem[]>([]);
  const [bagEdits, setBagEdits] = useState<Record<string, BagEdit>>({});
  const [leatherBags, setLeatherBags] = useState<BagItem[]>([]);
  const [bagType, setBagType] = useState<MaterialFilter>("all");
  const inventory = useMemo(() => applyRegisterEdits([...shopBags, ...leatherBags], bagEdits), [shopBags, leatherBags, bagEdits]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [showOutOfStock, setShowOutOfStock] = useState(false);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [customDiscount, setCustomDiscount] = useState<number>(0);
  const [discountText, setDiscountText] = useState("");
  const [discountOpen, setDiscountOpen] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [editingItem, setEditingItem] = useState<BagItem | null>(null);

  // Sheets and menus
  const [menuOpen, setMenuOpen] = useState(false);
  const [saleSheetOpen, setSaleSheetOpen] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customPrice, setCustomPrice] = useState("");
  const [customError, setCustomError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; sticky: boolean; key: number } | null>(null);

  // Taking payment
  const [squareConfig, setSquareConfig] = useState<{ applicationId?: string; locationId?: string; environment?: string } | null>(null);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [isDeposit, setIsDeposit] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentError, setPaymentError] = useState<{ message: string; tender: Tender } | null>(null);
  const [generatedCheckoutUrl, setGeneratedCheckoutUrl] = useState<string | null>(null);
  const [helpOpen, setHelpOpen] = useState<"square" | "remote" | null>(null);
  const [isOfflineMode, setIsOfflineMode] = useState(!navigator.onLine);
  const [tenderMethod, setTenderMethod] = useState<Tender>(() => {
    if (typeof navigator !== "undefined" && (/iPad|iPhone|iPod|Android/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))) {
      return "app_switch";
    }
    return "square_link";
  });
  const [posCardInstance, setPosCardInstance] = useState<any>(null);
  const [isPosSquareInitializing, setIsPosSquareInitializing] = useState<boolean>(false);
  const [showDiagnosticsModal, setShowDiagnosticsModal] = useState<boolean>(false);
  const [diagnosticsReport, setDiagnosticsReport] = useState<DeepLinkDiagnosticReport | null>(null);
  const [isInsideIframe] = useState<boolean>(() => {
    try {
      return typeof window !== "undefined" && window.self !== window.top;
    } catch (_) {
      return true;
    }
  });

  // A sale handed to the Square app: when it was handed over (null when none is waiting)
  const [awaitingSince, setAwaitingSince] = useState<number | null>(null);
  const handedSale = useRef<{ record: PendingSale; stored: boolean } | null>(null);
  const [paid, setPaid] = useState<PaidScreen | null>(null);
  const soldRecently = useRef<{ id: string; newStock: number; at: number }[]>([]);
  const menuRef = useRef<HTMLDivElement>(null);
  const callbackInputRef = useRef<HTMLInputElement>(null);
  const startedRef = useRef(false);

  useBodyScrollLock(true);

  // A short message at the top of the register. Important ones stay until dismissed.
  const say = useCallback((text: string, sticky = false) => {
    setNotice({ text, sticky, key: Date.now() + Math.random() });
  }, []);

  useEffect(() => {
    if (!notice || notice.sticky) return;
    const timer = window.setTimeout(() => setNotice(null), 4500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  // The bags: the admin's own lists first (same count as the rest of the admin), then the site, then this device's copy.
  const syncBags = useCallback(async () => {
    let ready: any[] = sellableRegisterBags(activeReadyMadeBags);
    let soldOut: any[] = (soldOutReadyMadeBags || []).filter((bag) => !isDonatedReadyMadePiece(bag));

    // A full list to take both groups from, when the admin's own lists hold nothing.
    const takeFrom = (list: any[]) => {
      const sellable = sellableRegisterBags(list);
      if (sellable.length === 0) return;
      ready = sellable;
      if (soldOut.length === 0) soldOut = soldOutRegisterBags(list);
    };

    if (ready.length === 0 && soldOut.length === 0) {
      takeFrom(catalogMaterials);

      if (ready.length === 0) {
        try {
          const res = await fetch("/api/bags");
          if (res.ok) {
            const data = await res.json();
            takeFrom(Array.isArray(data?.data) ? data.data : []);
          }
        } catch (err) {
          console.warn("Primary live bags fetch error:", err);
        }
      }

      if (ready.length === 0) {
        try {
          const res = await fetch("/api/materials");
          if (res.ok) {
            const data = await res.json();
            takeFrom(Array.isArray(data.data) ? data.data : (Array.isArray(data) ? data : []));
          }
        } catch (err) {
          console.warn("Secondary materials fetch error:", err);
        }
      }

      if (ready.length === 0) {
        try {
          takeFrom(JSON.parse(localStorage.getItem("hc_materials") || "[]"));
        } catch (e) {}
      }
    }

    if (ready.length > 0 || soldOut.length > 0) {
      const list = registerBagList(ready.map(mapFirestoreBagToItem), soldOut.map(mapFirestoreBagToItem));
      // Data fetched a moment before a sale can still show a sold bag in stock: the sale wins for a short while.
      setShopBags(holdSoldStock(list, soldRecently.current, Date.now()));
    }
  }, [catalogMaterials, activeReadyMadeBags, soldOutReadyMadeBags]);

  // Leather bags have their own list in the studio, so they are fetched on their own.
  const syncLeather = useCallback(async () => {
    const res = await fetch("/api/leather-pieces");
    if (!res.ok) throw new Error("The leather bags could not be loaded.");
    const data = await res.json();
    const list: BagItem[] = (Array.isArray(data?.data) ? data.data : []).map(leatherRegisterBag);
    setLeatherBags(holdSoldStock(list, soldRecently.current, Date.now()));
  }, []);

  useEffect(() => {
    syncBags();
  }, [syncBags]);

  useEffect(() => {
    syncLeather().catch((err) => {
      console.warn("Register: leather bags were not loaded", err);
      say("The leather bags could not be loaded. Tap … then Refresh bags.", true);
    });
  }, [syncLeather, say]);

  const refreshBags = useCallback(async (announce: boolean) => {
    if (announce && !navigator.onLine) {
      say("You're offline, so the bags could not be refreshed.", true);
      return;
    }
    try {
      if (onRefreshBags) await onRefreshBags();
      else await syncBags();
      await syncLeather();
      if (announce) say("Bags refreshed.");
    } catch (_) {
      if (announce) say("The bags could not be refreshed. Check the connection.", true);
    }
  }, [onRefreshBags, syncBags, syncLeather, say]);

  // Markets, Square settings and the connection: once, when the register opens
  useEffect(() => {
    const unsubscribeMarkets = subscribeToMarkets(
      (firestoreMarkets) => {
        if (Array.isArray(firestoreMarkets) && firestoreMarkets.length > 0) {
          setMarkets(firestoreMarkets);
          // If no market is picked yet, start on today's, else the next one coming up. A market's own
          // "upcoming" label is not enough: one that is long over can still carry it.
          setMarketId((prevId) => {
            const exists = firestoreMarkets.some((m) => String(m.id) === String(prevId));
            if (!exists || prevId === "market-local") {
              const first = pickRegisterMarket(firestoreMarkets) || firestoreMarkets[0];
              setMarketName(first.name);
              return first.id;
            }
            return prevId;
          });
        }
      },
      (err) => {
        console.warn("Markets subscription notice, using local cache:", err);
        try {
          const stored = JSON.parse(localStorage.getItem("hc_markets") || "[]");
          if (stored.length > 0) setMarkets(stored);
        } catch (_) {}
      }
    );

    fetch('/api/config/square')
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setSquareConfig(data);
        }
      })
      .catch(err => console.error("Failed to load Square config", err));

    const handleOnline = () => setIsOfflineMode(false);
    const handleOffline = () => setIsOfflineMode(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      unsubscribeMarkets();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleQuickAddMarket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickMarketName.trim()) return;
    setIsSavingQuickMarket(true);
    try {
      const added = await addFirestoreMarket({
        name: quickMarketName.trim(),
        venueAddress: quickMarketLocation.trim(),
        location: quickMarketLocation.trim(),
        status: 'active',
        startDate: dallasToday()
      });
      const newMarket = added.market;
      if (!added.saved || !newMarket) {
        // Nothing was stored, so the sale stays where it was and the typed name stays in the box.
        say("The market wasn't added. Check your connection and try again.", true);
        return;
      }
      setMarkets((current) => (current.some((m) => String(m.id) === String(newMarket.id)) ? current : [...current, newMarket]));
      setMarketId(newMarket.id);
      setMarketName(newMarket.name);
      say(`${newMarket.name} added. Sales are now saved under it.`);
      setQuickMarketName('');
      setQuickMarketLocation('');
      setIsQuickAddMarketOpen(false);
    } catch (err: any) {
      say("The market wasn't added. Check your connection and try again.", true);
    } finally {
      setIsSavingQuickMarket(false);
    }
  };

  // What the customer is charged
  const totals = useMemo(() => saleTotals(cart, customDiscount), [cart, customDiscount]);
  const cartTotal = totals.total;
  const countLabel = saleCountLabel(cart);
  // The switch only changes which bags are shown. A sale can hold both kinds.
  const shelf = useMemo(
    () => (bagType === "all" ? inventory : inventory.filter((bag) => (bag.material === "leather") === (bagType === "leather"))),
    [inventory, bagType]
  );
  const tiles = useMemo(
    () => visibleBags(shelf, { search: searchQuery, showSoldOut: showOutOfStock }),
    [shelf, searchQuery, showOutOfStock]
  );
  const soldOut = useMemo(() => soldOutCount(shelf), [shelf]);
  const soldOutLabel = showOutOfStock ? "Hide sold-out bags" : `Show ${soldOut} sold-out bag${soldOut === 1 ? "" : "s"}`;
  const chargeLabel = totals.canCharge ? `Charge ${money(cartTotal)}` : "Charge";

  const tapBag = (bag: BagItem) => {
    if (editMode) {
      setEditingItem(bag);
      return;
    }
    setCart((prev) => toggleBagInSale(prev, bag));
  };

  const setQuantity = (id: string, quantity: number) => {
    const next = changeLineQuantity(cart, id, quantity);
    setCart(next.cart);
    if (next.cappedAt !== null) say(`Only ${next.cappedAt} in stock.`);
  };

  const clearSaleFields = () => {
    setCart([]);
    setCustomDiscount(0);
    setDiscountText("");
    setDiscountOpen(false);
    setCustomerName("");
    setCustomerEmail("");
    setIsDeposit(false);
    setPaymentError(null);
    setGeneratedCheckoutUrl(null);
    setHelpOpen(null);
  };

  const openPay = () => {
    if (!totals.canCharge) return;
    setPaymentError(null);
    setSaleSheetOpen(false);
    setMenuOpen(false);
    setIsCheckoutOpen(true);
  };

  const closePay = () => {
    setIsCheckoutOpen(false);
    setPaymentError(null);
    setHelpOpen(null);
  };

  const addCustomPiece = (e: React.FormEvent) => {
    e.preventDefault();
    const name = customName.trim();
    const price = Math.round((Number(customPrice) || 0) * 100) / 100;
    if (!name || !(price > 0)) {
      setCustomError("Type what it is and a price above $0.");
      return;
    }
    const piece: BagItem = {
      id: `custom_${Date.now()}`,
      name,
      price,
      retailPrice: price,
      stock: 1,
      Current_Stock: 1,
      isCustom: true
    };
    setCart((prev) => [...prev, { item: piece, quantity: 1 }]);
    setCustomName("");
    setCustomPrice("");
    setCustomError(null);
    setCustomOpen(false);
  };

  // Change bag: a market-day price or a bag left at home. Kept on this register only; the shop's records do not change.
  const editingShopBag = editingItem ? shopBags.find((bag) => bag.id === editingItem.id) || null : null;
  const editingShopCount = editingShopBag ? bagStock(editingShopBag) : 0;

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem || !editingShopBag) {
      setEditingItem(null);
      return;
    }
    const edit: BagEdit = {
      name: editingItem.name,
      price: Number(editingItem.retailPrice ?? editingItem.price ?? 0),
      stock: Number(editingItem.stock ?? editingItem.Current_Stock ?? 0)
    };
    const changed = applyRegisterEdits([editingShopBag], { [editingShopBag.id]: edit })[0];
    setBagEdits((prev) => ({ ...prev, [editingShopBag.id]: edit }));
    setCart((prev) => changeBagInSale(prev, changed));
    setEditingItem(null);
    say(`${changed.name} changed on this register.`);
  };

  const undoBagEdit = () => {
    if (!editingItem) return;
    const id = editingItem.id;
    setBagEdits((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    if (editingShopBag) {
      setCart((prev) => changeBagInSale(prev, editingShopBag));
      say(`${editingShopBag.name} is back to the shop's price and count.`);
    }
    setEditingItem(null);
  };

  // Fresh bag data while a sale is open (a bag sold online a minute ago): the sale follows it.
  useEffect(() => {
    const next = followBagList(cart, inventory);
    if (next.cart === cart) return;
    setCart(next.cart);
    if (next.removed.length > 0) {
      const several = next.removed.length > 1;
      say(
        `${listInWords(next.removed)} ${several ? "are" : "is"} sold out now, so ${several ? "they were" : "it was"} taken out of this sale.`,
        true
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inventory]);

  // The card form (Square's own secure fields) is put in place when "Type card" is picked
  useEffect(() => {
    let isMounted = true;
    let cardObj: any = null;

    if (isCheckoutOpen && tenderMethod === "card") {
      setIsPosSquareInitializing(true);

      const initPosSquare = async () => {
        try {
          const { payments } = await initializeSquarePayments();
          if (!isMounted) return;

          const resolvedPayments = payments && typeof payments.then === "function"
            ? await payments
            : payments;

          if (!resolvedPayments || typeof resolvedPayments.card !== "function") {
            console.warn("Square POS payments instance or card() method is not available.");
            if (isMounted) setIsPosSquareInitializing(false);
            return;
          }

          const container = document.getElementById("pos-card-container");
          if (!container) {
            setTimeout(initPosSquare, 120);
            return;
          }

          container.innerHTML = "";

          const card = await resolvedPayments.card({
            style: {
              input: {
                backgroundColor: "#FFFFFF",
                color: "#1C1917",
                fontSize: "14px"
              },
              "input::placeholder": {
                color: "#A8A29E"
              },
              ".input-container.is-focus": {
                borderColor: "#7A5D33"
              }
            }
          });

          if (!isMounted) {
            try { card.destroy(); } catch (_) {}
            return;
          }

          await card.attach("#pos-card-container");
          cardObj = card;

          if (isMounted) {
            setPosCardInstance(card);
            setIsPosSquareInitializing(false);
          }
        } catch (err: any) {
          console.warn("Square POS card mount error:", err);
          if (isMounted) {
            setIsPosSquareInitializing(false);
          }
        }
      };

      const timer = setTimeout(initPosSquare, 80);

      return () => {
        isMounted = false;
        clearTimeout(timer);
        if (cardObj) {
          try { cardObj.destroy(); } catch (_) {}
        }
        setPosCardInstance(null);
      };
    }
  }, [isCheckoutOpen, tenderMethod]);

  const checkIsAndroid = () => {
    if (typeof navigator === 'undefined') return false;
    return /Android/i.test(navigator.userAgent);
  };

  // The web address Square sends the seller back to. It has to match the one saved with Square.
  const [customCallbackOverride, setCustomCallbackOverride] = useState<string>(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem('hc_square_callback_override') || '';
    }
    return '';
  });

  const squareClientId = squareConfig?.applicationId || (import.meta as any).env?.VITE_SQUARE_APPLICATION_ID || "sq0idp--I9qLq50ZolZ57tjVR_a6A";

  const posCallbackUrl = useMemo(() => {
    if (customCallbackOverride.trim()) {
      return customCallbackOverride.trim();
    }
    if (typeof window === "undefined") return "";
    return window.location.origin;
  }, [customCallbackOverride]);

  const handleUpdateCallbackOverride = (url: string) => {
    const trimmed = url.trim();
    setCustomCallbackOverride(trimmed);
    if (typeof window !== "undefined") {
      if (trimmed) {
        localStorage.setItem('hc_square_callback_override', trimmed);
      } else {
        localStorage.removeItem('hc_square_callback_override');
      }
    }
    say(trimmed ? "Return address saved." : "Back to the usual return address.");
  };

  const posOrderNotes = useMemo(() => {
    return "Hook & Chain Pop-up: " + cart.map(c => `${c.quantity}x ${c.item.name}`).join(", ");
  }, [cart]);

  const iosDeepLinkUrl = useMemo(() => {
    return buildSquareIosDeepLink({
      amountInCents: Math.round(cartTotal * 100),
      clientId: squareClientId,
      callbackUrl: posCallbackUrl,
      notes: posOrderNotes
    });
  }, [cartTotal, squareClientId, posCallbackUrl, posOrderNotes]);

  const androidDeepLinkUrl = useMemo(() => {
    return buildSquareAndroidDeepLink({
      amountInCents: Math.round(cartTotal * 100),
      clientId: squareClientId,
      callbackUrl: posCallbackUrl,
      notes: posOrderNotes
    });
  }, [cartTotal, squareClientId, posCallbackUrl, posOrderNotes]);

  const openCardReaderHelp = () => {
    setDiagnosticsReport(runDeepLinkDiagnostics(Math.round(cartTotal * 100), squareClientId, posCallbackUrl));
    setShowDiagnosticsModal(true);
    setMenuOpen(false);
  };

  // ── After a sale is saved ──
  const afterSavedSale = (decremented: unknown) => {
    const list: { id: string; newStock: number }[] = Array.isArray(decremented) ? decremented : [];
    const at = Date.now();
    soldRecently.current = [
      ...soldRecently.current.filter((sale) => at - sale.at <= SOLD_STOCK_HOLD_MS),
      ...list.map((d) => ({ id: String(d.id), newStock: Math.max(0, Number(d.newStock) || 0), at }))
    ];
    setShopBags((prev) => stockAfterSale(prev, list));
    setLeatherBags((prev) => stockAfterSale(prev, list));
    clearSaleFields();
    refreshBags(false);
  };

  /** Puts a sale that was handed to Square back on screen (this tab was reloaded, or Square came back in a new tab). */
  const restoreSale = (sale: PendingSale) => {
    setCart(sale.cart as CartItem[]);
    const discount = pendingSaleDiscount(sale);
    setCustomDiscount(discount);
    setDiscountText(discount > 0 && !DISCOUNT_STEPS.includes(discount) ? String(discount) : "");
    const mode = pendingSaleMode(sale);
    setRegisterMode(mode);
    if (mode === "market") {
      setMarketId(sale.marketId);
      setMarketName(sale.marketName);
    }
    setCustomerName(sale.customerName === "Walk-up Patron" ? "" : sale.customerName || "");
    setCustomerEmail(sale.customerEmail || "");
  };

  /**
   * Saves a sale the Square app took the payment for, and marks the bags sold.
   * Used when Square sends the seller back and when the seller answers "Yes, it was paid".
   */
  const saveSquareAppSale = async (sale: PendingSale) => {
    // Taken off this device first, so a second open register tab cannot save the same sale too.
    clearStored(PENDING_SALE_KEY);
    handedSale.current = null;
    setAwaitingSince(null);
    setIsCheckoutOpen(false);
    setSaleSheetOpen(false);
    setPaid({ status: "saving", total: sale.cartTotal });
    let answered = false;
    try {
      const res = await fetch("/api/pos/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cart: sale.cart,
          amount: sale.cartTotal,
          tenderType: "SQUARE_POS",
          marketId: sale.marketId,
          marketName: sale.marketName,
          customerName: sale.customerName || "Walk-up Patron",
          customerEmail: sale.customerEmail || ""
        })
      });
      answered = true;
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || "");
      }
      const message = paidMessage(soldLines(sale.cart, data.decrementedItems || []));
      const done: LastSale = { at: Date.now(), total: sale.cartTotal, message };
      writeStored(LAST_SALE_KEY, JSON.stringify(done));
      afterSavedSale(data.decrementedItems);
      setPaid({ status: "saved", total: sale.cartTotal, message });
    } catch (err: any) {
      console.error("Register: the Square app sale was not saved", err);
      // No answer from the site at all: keep the sale on this device so it can be saved once the connection is back.
      if (!answered) writeStored(PENDING_SALE_KEY, JSON.stringify(sale));
      setPaid({ status: "failed", total: sale.cartTotal, reason: String(err?.message || ""), sale });
    }
  };

  /** Another open register tab finished the sale this tab was waiting on. */
  const finishedInAnotherTab = (last: LastSale) => {
    const mine = handedSale.current;
    const kept = readPendingSale(readStored(PENDING_SALE_KEY), Date.now());
    if (mine && kept && kept.startedAt === mine.record.startedAt) clearStored(PENDING_SALE_KEY);
    handedSale.current = null;
    setAwaitingSince(null);
    setIsCheckoutOpen(false);
    setSaleSheetOpen(false);
    clearSaleFields();
    setPaid({ status: "saved", total: last.total, message: last.message || "Saved to your sales." });
    refreshBags(false);
  };

  // While a sale is with the Square app: notice when another tab on this device saves it
  useEffect(() => {
    if (awaitingSince === null) return;
    const check = () => {
      const last = readLastSale(readStored(LAST_SALE_KEY));
      if (last && isSaleFinishedElsewhere(last, awaitingSince)) finishedInAnotherTab(last);
    };
    const onStorage = (event: StorageEvent) => {
      if (!event.key || event.key === LAST_SALE_KEY) check();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", check);
    window.addEventListener("pageshow", check);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", check);
      window.removeEventListener("pageshow", check);
      document.removeEventListener("visibilitychange", onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [awaitingSince]);

  /** Tap to pay: the sale is kept on this device, then the Square app is opened to take the payment. */
  const handOffToSquare = (launch: "app" | "link-tapped") => {
    if (cart.length === 0 || !totals.canCharge) return;
    setPaymentError(null);
    const now = Date.now();
    const record = pendingSaleRecord({
      cart,
      total: cartTotal,
      mode: registerMode,
      marketId,
      marketName,
      customerName,
      customerEmail,
      now
    });
    handedSale.current = { record, stored: writeStored(PENDING_SALE_KEY, JSON.stringify(record)) };
    if (launch === "app") {
      setAwaitingSince(now);
      triggerTopLevelDeepLink(checkIsAndroid() ? androidDeepLinkUrl : iosDeepLinkUrl);
    } else {
      // A link the seller tapped opens the app by itself; the question shows once the link has been followed.
      window.setTimeout(() => setAwaitingSince(now), 60);
    }
  };

  const openSquareAgain = () => {
    const record = handedSale.current?.record;
    if (!record) return;
    const link = {
      amountInCents: Math.round(record.cartTotal * 100),
      clientId: squareClientId,
      callbackUrl: posCallbackUrl,
      notes: "Hook & Chain Pop-up: " + record.cart.map((c) => `${c.quantity}x ${c.item.name}`).join(", ")
    };
    triggerTopLevelDeepLink(checkIsAndroid() ? buildSquareAndroidDeepLink(link) : buildSquareIosDeepLink(link));
  };

  const answerPaidInSquare = () => {
    const mine = handedSale.current;
    const last = readLastSale(readStored(LAST_SALE_KEY));
    if (last && isSaleFinishedElsewhere(last, awaitingSince)) {
      finishedInAnotherTab(last);
      return;
    }
    if (!mine) {
      setAwaitingSince(null);
      return;
    }
    if (mine.stored) {
      // The kept sale is read as of the moment it was handed over, so a long wait does not lose it.
      const kept = readPendingSale(readStored(PENDING_SALE_KEY), mine.record.startedAt);
      if (!kept || kept.startedAt !== mine.record.startedAt) {
        say("This sale is being saved in another tab, or is already saved. Look in Orders before charging again.", true);
        return;
      }
    }
    saveSquareAppSale(mine.record);
  };

  const answerNotPaid = () => {
    const mine = handedSale.current;
    const kept = readPendingSale(readStored(PENDING_SALE_KEY), mine ? mine.record.startedAt : Date.now());
    if (mine && kept && kept.startedAt === mine.record.startedAt) clearStored(PENDING_SALE_KEY);
    handedSale.current = null;
    setAwaitingSince(null);
    setIsCheckoutOpen(true);
  };

  // When the register opens: a return from the Square app, or a sale that was still waiting on Square
  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    const result = readSquareReturn(window.location.search);
    const waiting = readPendingSale(readStored(PENDING_SALE_KEY), Date.now());

    if (result.outcome === "none") {
      // This tab was reloaded while the Square app was open: ask again instead of losing the sale.
      if (waiting) {
        restoreSale(waiting);
        handedSale.current = { record: waiting, stored: true };
        setIsCheckoutOpen(true);
        setAwaitingSince(waiting.startedAt);
      }
      return;
    }

    // Tidy the address so a reload does not read the same return twice.
    try {
      window.history.replaceState(window.history.state, document.title, window.location.pathname + window.location.hash);
    } catch (_) {}

    if (result.outcome === "failed") {
      clearStored(PENDING_SALE_KEY);
      if (waiting) restoreSale(waiting);
      say(`${squareErrorInWords(result.code)} Nothing was marked sold.`, true);
      return;
    }

    if (!waiting) {
      say(unmatchedPaidReturnMessage(readLastSale(readStored(LAST_SALE_KEY)), Date.now()), true);
      return;
    }
    restoreSale(waiting);
    saveSquareAppSale(waiting);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Pay link: Square's own payment page (Apple Pay, Google Pay or a card). */
  const openPayLink = async () => {
    if (cart.length === 0) return;
    setPaymentError(null);
    try {
      setIsProcessing(true);

      const res = await fetch("/api/square/create-payment-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cartItems: cart.map(c => ({
            item: {
              id: c.item.id,
              name: c.item.name,
              ...(c.item.material ? { material: c.item.material } : {}),
              retailPrice: c.item.retailPrice ?? c.item.price ?? 0,
              price: c.item.retailPrice ?? c.item.price ?? 0
            },
            quantity: c.quantity
          })),
          totalAmount: cartTotal,
          customerDetails: {
            name: customerName.trim() || "Patron",
            email: customerEmail.trim() || ""
          },
          orderType: isDeposit ? "Bespoke Commission Deposit" : (registerMode === "market" ? "Pop-Up Market Remote Sale" : "Studio In-Person Sale"),
          notes: registerMode === "market" ? `Market: ${marketName}` : "Dallas Atelier Studio Direct (In-Person)"
        })
      });

      const responseText = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(responseText);
      } catch (parseErr) {
        throw new Error("");
      }

      const checkoutUrl = data.url || data.paymentLink || data.checkoutUrl;
      if (!res.ok || !data.success || !checkoutUrl) {
        throw new Error(data.error || "");
      }

      setGeneratedCheckoutUrl(checkoutUrl);
      window.location.assign(checkoutUrl);
    } catch (err: any) {
      console.error("Square checkout error:", err);
      setPaymentError({ message: err.message || "The pay link could not be made.", tender: "square_link" });
    } finally {
      setIsProcessing(false);
    }
  };

  /** Type card: the card is charged through Square, then the sale is saved and the bags marked sold. */
  const chargeTypedCard = async () => {
    if (cart.length === 0) return;
    setPaymentError(null);
    setIsProcessing(true);

    try {
      if (!posCardInstance) {
        throw new Error("The card box is still loading. Wait a moment, then try again.");
      }
      const tokenResult = await posCardInstance.tokenize();
      if (tokenResult.status !== "OK") {
        const errMsg = tokenResult.errors
          ? tokenResult.errors.map((err: any) => err.message).join(" ")
          : "The card couldn't be read. Check the card details and try again.";
        throw new Error(errMsg);
      }
      const sourceId: string = tokenResult.token;

      const res = await fetch("/api/pos/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cart: cart.map(c => ({
            item: {
              ...c.item,
              price: c.item.price ?? c.item.retailPrice ?? 0,
              retailPrice: c.item.retailPrice ?? c.item.price ?? 0,
              stock: c.item.stock ?? c.item.Current_Stock ?? 0,
              Current_Stock: c.item.Current_Stock ?? c.item.stock ?? 0
            },
            quantity: c.quantity
          })),
          amount: cartTotal,
          tenderType: "SQUARE_CARD",
          sourceId,
          origin: registerMode === "market" ? "Market_POS" : "Studio_In_Person",
          marketId: registerMode === "market" ? marketId : "studio-in-person",
          marketName: registerMode === "market" ? marketName : "Dallas Atelier Studio (In-Person)",
          customerName: customerName.trim() || "Walk-up Patron",
          customerEmail: customerEmail.trim() || ""
        })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || "");
      }

      const total = cartTotal;
      const message = paidMessage(soldLines(cart, data.decrementedItems || []));
      setIsCheckoutOpen(false);
      setSaleSheetOpen(false);
      afterSavedSale(data.decrementedItems);
      setPaid({ status: "saved", total, message });
    } catch (err: any) {
      console.error("POS Checkout error:", err);
      setPaymentError({ message: err.message || "", tender: "card" });
    } finally {
      setIsProcessing(false);
    }
  };

  const submitPay = () => {
    if (isProcessing || !totals.canCharge) return;
    if (tenderMethod === "app_switch") handOffToSquare("app");
    else if (tenderMethod === "square_link") openPayLink();
    else chargeTypedCard();
  };

  const pickTender = (tender: Tender) => {
    setTenderMethod(tender);
    setPaymentError(null);
    if (tender !== "app_switch" && helpOpen === "square") setHelpOpen(null);
  };

  // Escape closes whatever is on top
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (paid || awaitingSince !== null) return;
      if (showDiagnosticsModal) setShowDiagnosticsModal(false);
      else if (editingItem) setEditingItem(null);
      else if (isQuickAddMarketOpen) setIsQuickAddMarketOpen(false);
      else if (customOpen) setCustomOpen(false);
      else if (isCheckoutOpen) closePay();
      else if (saleSheetOpen) setSaleSheetOpen(false);
      else if (menuOpen) setMenuOpen(false);
      else if (searchOpen) {
        setSearchOpen(false);
        setSearchQuery("");
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  // The "…" menu closes on a tap outside it
  useEffect(() => {
    if (!menuOpen) return;
    const close = (event: MouseEvent | TouchEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("touchstart", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("touchstart", close);
    };
  }, [menuOpen]);

  // The sale sheet belongs to narrow screens; wide ones show the sale in the side rail
  useEffect(() => {
    const onResize = () => {
      if (window.matchMedia("(min-width: 1000px)").matches) setSaleSheetOpen(false);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const submitLabel = (() => {
    if (tenderMethod === "app_switch") return `Charge ${money(cartTotal)} in Square`;
    if (tenderMethod === "square_link") return isProcessing ? "Making the pay link…" : `Open pay link for ${money(cartTotal)}`;
    return isProcessing ? "Charging the card…" : `Charge ${money(cartTotal)} to card`;
  })();

  const crochetInSale = cart.some((line) => line.item.material !== "leather");
  const leatherInSale = cart.some((line) => line.item.material === "leather");
  const payLinkAfterwards = !leatherInSale
    ? "Afterwards, mark the bags sold out under Ready-made bags."
    : crochetInSale
      ? "Leather bags are marked sold once it's paid. Mark the crochet ones sold out under Ready-made bags."
      : "Leather bags are marked sold once it's paid.";
  const tenderHint =
    tenderMethod === "app_switch"
      ? "Opens the Square app. The customer taps their card or phone, then you come back here."
      : tenderMethod === "square_link"
        ? `Opens Square's payment page for Apple Pay, Google Pay or a card. ${payLinkAfterwards}`
        : "Type the card number here. The bags are marked sold as soon as the card goes through.";

  const waitingSale = awaitingSince !== null ? handedSale.current?.record ?? null : null;

  // ── The sale: lines, discount, total, Charge. In the side rail on wide screens, in a sheet on narrow ones. ──
  const renderSale = (inSheet: boolean) => (
    <>
      <div className="reg-sale-h">
        <h2>This sale</h2>
        <div className="reg-sale-acts">
          {cart.length > 0 && (
            <button type="button" className="reg-quiet" onClick={clearSaleFields}>
              Clear
            </button>
          )}
          {inSheet && (
            <button type="button" className="reg-icon" aria-label="Close" onClick={() => setSaleSheetOpen(false)}>
              <X size={22} />
            </button>
          )}
        </div>
      </div>
      {cart.length > 0 && <p className="reg-count">{countLabel}</p>}

      <div className="reg-receipt">
        {cart.length === 0 ? (
          <p className="reg-receipt-empty">Tap a bag to start a sale.</p>
        ) : (
          cart.map((line) => {
            const custom = isCustomPiece(line.item);
            const stock = bagStock(line.item);
            return (
              <div className="reg-lnwrap" data-testid="register-sale-line" key={line.item.id}>
                <div className="reg-ln">
                  <span className="n">{line.item.name}</span>
                  <span className="dots" aria-hidden="true" />
                  <span className="a">{money(lineAmount(line))}</span>
                  <button
                    type="button"
                    className="x"
                    aria-label={`Remove ${line.item.name}`}
                    onClick={() => setQuantity(line.item.id, 0)}
                  >
                    <X size={16} />
                  </button>
                </div>
                {(custom || stock > 1) && (
                  <div className="reg-qty">
                    <button
                      type="button"
                      aria-label={`One fewer ${line.item.name}`}
                      onClick={() => setQuantity(line.item.id, line.quantity - 1)}
                    >
                      <Minus size={16} />
                    </button>
                    <b>{line.quantity}</b>
                    <button
                      type="button"
                      aria-label={`One more ${line.item.name}`}
                      disabled={!custom && line.quantity >= stock}
                      onClick={() => setQuantity(line.item.id, line.quantity + 1)}
                    >
                      <Plus size={16} />
                    </button>
                    <span>{money(bagPrice(line.item))} each</span>
                  </div>
                )}
              </div>
            );
          })
        )}

        {totals.discount > 0 && (
          <div className="reg-ln reg-ln--disc">
            <span className="n">Discount</span>
            <span className="dots" aria-hidden="true" />
            <span className="a">−{money(totals.discount)}</span>
          </div>
        )}

        {cart.length > 0 &&
          (discountOpen ? (
            <div className="reg-disc">
              <div className="reg-disc-row">
                {DISCOUNT_STEPS.map((step) => (
                  <button
                    type="button"
                    key={step}
                    aria-pressed={customDiscount === step}
                    onClick={() => {
                      setCustomDiscount(step);
                      setDiscountText("");
                    }}
                  >
                    ${step} off
                  </button>
                ))}
              </div>
              <label className="reg-disc-other">
                <span>Another amount</span>
                <input
                  className="reg-field"
                  inputMode="decimal"
                  placeholder="$0"
                  value={discountText}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/[^0-9.]/g, "");
                    setDiscountText(raw);
                    setCustomDiscount(Math.max(0, Number(raw) || 0));
                  }}
                />
              </label>
              <div className="reg-disc-foot">
                {customDiscount > 0 ? (
                  <button
                    type="button"
                    className="reg-quiet"
                    onClick={() => {
                      setCustomDiscount(0);
                      setDiscountText("");
                    }}
                  >
                    Remove discount
                  </button>
                ) : (
                  <span />
                )}
                <button type="button" className="reg-link" onClick={() => setDiscountOpen(false)}>
                  Done
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="reg-link reg-disc-open"
              data-testid="register-discount-open"
              onClick={() => setDiscountOpen(true)}
            >
              {customDiscount > 0 ? "Change the discount" : "Add a discount"}
            </button>
          ))}

        <div className="reg-tear" aria-hidden="true" />
        <div className="reg-tot">
          <span className="k reg-money">Total</span>
          <span className="v reg-money" data-testid="register-total">{money(cartTotal)}</span>
        </div>
      </div>

      <button
        type="button"
        className="reg-charge reg-charge--full"
        data-testid="register-charge"
        disabled={!totals.canCharge}
        onClick={openPay}
      >
        {chargeLabel}
      </button>
    </>
  );

  const layer = (
    <section className="reg" data-testid="register" aria-label="In-person register">
      {/* One slim bar: back, where you're selling, search, the extras */}
      <header className={`reg-bar${searchOpen ? " is-searching" : ""}`} data-testid="register-header">
        <button type="button" className="reg-back" data-testid="register-back" aria-label="Back to the studio" onClick={() => onExit?.()}>
          <ArrowLeft size={20} />
          <span>Back</span>
        </button>

        <div className="reg-mode" role="group" aria-label="Where you're selling">
          <button
            type="button"
            data-testid="register-mode-market"
            aria-pressed={registerMode === "market"}
            onClick={() => setRegisterMode("market")}
          >
            <span className="reg-wide-only">At a market</span>
            <span className="reg-narrow-only">Market</span>
          </button>
          <button
            type="button"
            data-testid="register-mode-studio"
            aria-pressed={registerMode === "studio"}
            onClick={() => setRegisterMode("studio")}
          >
            <span className="reg-wide-only">At the studio</span>
            <span className="reg-narrow-only">Studio</span>
          </button>
        </div>

        {registerMode === "market" &&
          (markets.length > 0 ? (
            <select
              className="reg-market"
              data-testid="register-market"
              aria-label="Which market"
              value={marketId}
              onChange={(e) => {
                if (e.target.value === "__add") {
                  setIsQuickAddMarketOpen(true);
                  return;
                }
                const picked = markets.find((m) => String(m.id) === e.target.value);
                if (picked) {
                  setMarketId(picked.id);
                  setMarketName(picked.name);
                }
              }}
            >
              {!markets.some((m) => String(m.id) === String(marketId)) && <option value={marketId}>{marketName}</option>}
              {marketsInOrder.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
              <option value="__add">Add a market…</option>
            </select>
          ) : (
            <input
              className="reg-market"
              data-testid="register-market"
              aria-label="Market name"
              placeholder="Market name"
              value={marketName}
              onChange={(e) => setMarketName(e.target.value)}
            />
          ))}

        <span className="reg-grow" />

        <label className="reg-search">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            data-testid="register-search"
            aria-label="Search bags"
            placeholder="Search bags"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </label>
        <button
          type="button"
          className="reg-icon reg-narrow-only"
          data-testid="register-search-open"
          aria-label="Search bags"
          onClick={() => setSearchOpen(true)}
        >
          <Search size={21} />
        </button>

        <div className="reg-menu-wrap" ref={menuRef}>
          <button
            type="button"
            className="reg-icon"
            data-testid="register-more"
            aria-label="More"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <MoreHorizontal size={22} />
          </button>
          {menuOpen && (
            <div className="reg-menu" role="menu">
              <button
                type="button"
                role="menuitem"
                data-testid="register-more-custom"
                onClick={() => {
                  setMenuOpen(false);
                  setCustomOpen(true);
                }}
              >
                <Plus size={18} />
                Custom piece
              </button>
              <button
                type="button"
                role="menuitem"
                data-testid="register-more-soldout"
                onClick={() => {
                  setMenuOpen(false);
                  setShowOutOfStock((shown) => !shown);
                }}
              >
                {showOutOfStock ? <EyeOff size={18} /> : <Eye size={18} />}
                {showOutOfStock ? "Hide sold-out bags" : "Show sold-out bags"}
              </button>
              <button
                type="button"
                role="menuitem"
                data-testid="register-more-refresh"
                onClick={() => {
                  setMenuOpen(false);
                  refreshBags(true);
                }}
              >
                <RefreshCw size={18} />
                Refresh bags
              </button>
              <button
                type="button"
                role="menuitem"
                data-testid="register-more-edit"
                onClick={() => {
                  setMenuOpen(false);
                  setEditMode((on) => !on);
                }}
              >
                <Pencil size={18} />
                {editMode ? "Stop changing bags" : "Change a price or stock"}
              </button>
              <button
                type="button"
                role="menuitem"
                data-testid="register-more-market"
                onClick={() => {
                  setMenuOpen(false);
                  setRegisterMode("market");
                  setIsQuickAddMarketOpen(true);
                }}
              >
                <Store size={18} />
                Add a market
              </button>
              <button type="button" role="menuitem" data-testid="register-more-reader" onClick={openCardReaderHelp}>
                <Wrench size={18} />
                Card reader help
              </button>
            </div>
          )}
        </div>

        {searchOpen && (
          <div className="reg-searchrow reg-narrow-only">
            <label className="reg-search">
              <Search size={18} aria-hidden="true" />
              <input
                type="search"
                data-testid="register-search"
                aria-label="Search bags"
                placeholder="Search bags"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </label>
            <button
              type="button"
              data-testid="register-search-close"
              onClick={() => {
                setSearchOpen(false);
                setSearchQuery("");
              }}
            >
              Done
            </button>
          </div>
        )}
      </header>

      {isOfflineMode && (
        <div className="reg-strip" role="status">
          <span>You're offline. Payments and stock updates need a connection.</span>
        </div>
      )}
      {editMode && (
        <div className="reg-strip">
          <span>Tap a bag to change its price or count on this register.</span>
          <button type="button" onClick={() => setEditMode(false)}>
            Done
          </button>
        </div>
      )}

      <div className="reg-stage">
        <div className="reg-bags">
          {leatherBags.length > 0 && (
            <div className="reg-mode reg-type" role="group" aria-label="Which bags to show">
              {MATERIAL_FILTERS.map((choice) => (
                <button
                  type="button"
                  key={choice.value}
                  data-testid={`register-type-${choice.value}`}
                  aria-pressed={bagType === choice.value}
                  onClick={() => setBagType(choice.value)}
                >
                  {choice.label}
                </button>
              ))}
            </div>
          )}
          {inventory.length === 0 && (
            <div className="reg-empty">
              <strong>No bags to sell yet</strong>
              Add ready-made bags in the studio, or ring up a custom piece below.
            </div>
          )}
          {inventory.length > 0 && tiles.length === 0 && (
            <div className="reg-empty">
              <strong>{searchQuery.trim() ? "No bag matches that search" : bagType === "all" ? "Every bag is sold out" : `No ${bagType} bags to sell right now`}</strong>
              {searchQuery.trim() ? "Try the style or the colour." : soldOut > 0 ? "The rest can be shown from the link below." : "Pick another type above."}
            </div>
          )}

          <div className="reg-grid">
            {tiles.map((bag) => {
              const { style, colour } = splitBagName(bag.name);
              const stock = bagStock(bag);
              const out = stock <= 0;
              const picked = cart.some((line) => line.item.id === bag.id);
              const photo = tilePhoto(bag.imageUrl);
              return (
                <button
                  type="button"
                  key={bag.id}
                  className="reg-tile"
                  data-testid="register-tile"
                  data-bag-id={bag.id}
                  aria-pressed={picked}
                  disabled={out && !editMode}
                  onClick={() => tapBag(bag)}
                >
                  <span className="reg-ph">
                    {photo ? (
                      <img src={photo} alt="" loading="lazy" decoding="async" />
                    ) : (
                      <span className="reg-ph-none">
                        <ArtisanBagIcon size={36} />
                      </span>
                    )}
                    <span className="reg-tick" aria-hidden="true">
                      <Check size={18} strokeWidth={3} />
                    </span>
                    {out ? (
                      <span className="reg-pill reg-pill--out">{bag.unavailableLabel || "Sold out"}</span>
                    ) : stock > 1 ? (
                      <span className="reg-pill">{stock} left</span>
                    ) : null}
                    {editMode && (
                      <span className="reg-pill reg-pill--edit">
                        <Pencil size={12} />
                        Change
                      </span>
                    )}
                  </span>
                  <span className="reg-row1">
                    <span className="reg-nm">{style}</span>
                    <span className="reg-pr">{tilePrice(bagPrice(bag))}</span>
                  </span>
                  <span className="reg-col">{colour}</span>
                </button>
              );
            })}

            <button
              type="button"
              className="reg-tile reg-tile--custom"
              data-testid="register-custom-tile"
              onClick={() => setCustomOpen(true)}
            >
              <span className="reg-ph">
                <Plus size={30} strokeWidth={1.6} />
              </span>
              <span className="reg-row1">
                <span className="reg-nm">Custom piece</span>
              </span>
              <span className="reg-col">Type a name and price</span>
            </button>
          </div>

          {soldOut > 0 && (
            <div className="reg-under">
              <button
                type="button"
                className="reg-link"
                data-testid="register-soldout-toggle"
                onClick={() => setShowOutOfStock((shown) => !shown)}
              >
                {soldOutLabel}
              </button>
            </div>
          )}
        </div>

        <aside className="reg-till" data-testid="register-sale" aria-label="This sale">
          {renderSale(false)}
        </aside>
      </div>

      {/* Narrow screens: the sale sits in a dock at the bottom */}
      <div className="reg-dock" data-testid="register-dock">
        <button
          type="button"
          className="reg-dock-sum"
          data-testid="register-dock-open"
          onClick={() => setSaleSheetOpen(true)}
        >
          <span className="reg-badge">
            <ArtisanBagIcon size={22} />
            {totals.count > 0 && <b>{totals.count}</b>}
          </span>
          <span>
            <span className="reg-dock-n">{cart.length > 0 ? countLabel : "Tap a bag to start"}</span>
            <span className="reg-dock-t reg-money">{money(cartTotal)}</span>
          </span>
        </button>
        <button
          type="button"
          className="reg-charge"
          data-testid="register-charge"
          disabled={!totals.canCharge}
          onClick={openPay}
        >
          {chargeLabel}
        </button>
      </div>

      {saleSheetOpen && (
        <>
          <div className="reg-veil" onClick={() => setSaleSheetOpen(false)} />
          <aside className="reg-sheet" data-testid="register-sale-sheet" role="dialog" aria-modal="true" aria-label="This sale">
            {renderSale(true)}
          </aside>
        </>
      )}

      {/* Custom piece */}
      {customOpen && (
        <>
          <div className="reg-veil" onClick={() => setCustomOpen(false)} />
          <form
            className="reg-sheet"
            data-testid="register-custom"
            role="dialog"
            aria-modal="true"
            aria-label="Custom piece"
            onSubmit={addCustomPiece}
          >
            <div className="reg-sheet-h">
              <div className="reg-sheet-t" role="heading" aria-level={2}>
                Custom piece
              </div>
              <button type="button" className="reg-icon" aria-label="Close" onClick={() => setCustomOpen(false)}>
                <X size={22} />
              </button>
            </div>
            <p className="reg-note">For something that is not in your bag list. It is added to this sale only.</p>
            <div className="reg-form">
              <label>
                What is it
                <input
                  className="reg-field"
                  autoFocus
                  placeholder="Extra strap"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                />
              </label>
              <label>
                Price
                <input
                  className="reg-field"
                  inputMode="decimal"
                  placeholder="$0.00"
                  value={customPrice}
                  onChange={(e) => setCustomPrice(e.target.value.replace(/[^0-9.]/g, ""))}
                />
              </label>
            </div>
            {customError && (
              <div className="reg-alert" role="alert">
                {customError}
              </div>
            )}
            <button type="submit" className="reg-charge reg-charge--full reg-pay-go">
              Add to sale
            </button>
          </form>
        </>
      )}

      {/* Take payment */}
      {isCheckoutOpen && awaitingSince === null && (
        <>
          <div className="reg-veil" onClick={closePay} />
          <form
            className="reg-sheet"
            data-testid="register-pay"
            role="dialog"
            aria-modal="true"
            aria-label="Take payment"
            onSubmit={(e) => e.preventDefault()}
          >
            <div className="reg-sheet-h">
              <div className="reg-sheet-t" role="heading" aria-level={2}>
                Take payment
              </div>
              <button type="button" className="reg-icon" aria-label="Close" onClick={closePay}>
                <X size={22} />
              </button>
            </div>
            <div className="reg-pay-total reg-money" data-testid="register-pay-total">
              {money(cartTotal)}
            </div>
            <div className="reg-pay-sub" data-testid="register-pay-sub">
              {countLabel} at {placeName(registerMode, marketName)}
            </div>

            <div className="reg-lab" id="reg-ways-label">
              How they're paying
            </div>
            <div className="reg-ways" role="group" aria-labelledby="reg-ways-label">
              <button
                type="button"
                className="reg-way"
                data-testid="register-way-tap"
                aria-pressed={tenderMethod === "app_switch"}
                onClick={() => pickTender("app_switch")}
              >
                <Smartphone size={22} />
                Tap to pay
              </button>
              <button
                type="button"
                className="reg-way"
                data-testid="register-way-link"
                aria-pressed={tenderMethod === "square_link"}
                onClick={() => pickTender("square_link")}
              >
                <Link2 size={22} />
                Pay link
              </button>
              <button
                type="button"
                className="reg-way"
                data-testid="register-way-card"
                aria-pressed={tenderMethod === "card"}
                onClick={() => pickTender("card")}
              >
                <CreditCard size={22} />
                Type card
              </button>
            </div>
            <p className="reg-hint" data-testid="register-pay-hint">
              {tenderHint}
            </p>

            {tenderMethod === "card" && (
              <div className="reg-card">
                <div id="pos-card-container" />
                {isPosSquareInitializing && <p className="reg-note">Loading the card form…</p>}
              </div>
            )}

            <div className="reg-lab">Customer (optional)</div>
            <div className="reg-fields">
              <input
                className="reg-field"
                aria-label="Customer name"
                placeholder="Name"
                autoComplete="off"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
              />
              <input
                className="reg-field"
                type="email"
                aria-label="Email for a receipt"
                placeholder="Email for receipt"
                autoComplete="off"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
              />
            </div>

            {(tenderMethod === "square_link" || helpOpen === "remote") && (
              <label className="reg-check">
                <input type="checkbox" checked={isDeposit} onChange={(e) => setIsDeposit(e.target.checked)} />
                <span>This is a deposit on a custom order</span>
              </label>
            )}

            {generatedCheckoutUrl && tenderMethod === "square_link" && (
              <div className="reg-panel">
                Pay link ready.{" "}
                <a className="reg-link" href={generatedCheckoutUrl} target="_top" rel="noopener noreferrer">
                  Open the pay link
                </a>
              </div>
            )}

            <div className="reg-pay-foot">
              {paymentError && (
                <div className="reg-alert" role="alert">
                  <strong>{paymentError.tender === "square_link" ? "The pay link was not made" : "The sale was not saved"}</strong>
                  {saleErrorInWords(paymentError.message)}
                  {paymentError.tender === "card" && mayHaveChargedCard(paymentError.message)
                    ? " If the card was charged, refund it in the Square app."
                    : ""}{" "}
                  Your sale is still here.
                </div>
              )}
              <button
                type="button"
                className="reg-charge reg-charge--full"
                data-testid="register-pay-submit"
                disabled={
                  isProcessing ||
                  !totals.canCharge ||
                  (tenderMethod === "card" && (!posCardInstance || isPosSquareInitializing))
                }
                onClick={submitPay}
              >
                {submitLabel}
              </button>
            </div>

            <div className="reg-helps">
              {tenderMethod === "app_switch" ? (
                <button
                  type="button"
                  className="reg-link"
                  aria-expanded={helpOpen === "square"}
                  onClick={() => setHelpOpen(helpOpen === "square" ? null : "square")}
                >
                  Square app didn't open?
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                className="reg-link"
                aria-expanded={helpOpen === "remote"}
                onClick={() => setHelpOpen(helpOpen === "remote" ? null : "remote")}
              >
                Customer not here?
              </button>
            </div>

            {helpOpen === "square" && tenderMethod === "app_switch" && (
              <div className="reg-panel">
                <p>Open the Square app yourself with one of these, take the payment, then come back here.</p>
                <div className="reg-panel-btns">
                  <a
                    className="reg-second"
                    href={iosDeepLinkUrl}
                    target="_top"
                    rel="noopener noreferrer"
                    onClick={() => handOffToSquare("link-tapped")}
                  >
                    Open Square on iPhone or iPad
                  </a>
                  <a
                    className="reg-second"
                    href={androidDeepLinkUrl}
                    target="_top"
                    rel="noopener noreferrer"
                    onClick={() => handOffToSquare("link-tapped")}
                  >
                    Open Square on Android
                  </a>
                </div>
                {isInsideIframe && (
                  <p>
                    This page is open inside a preview, which stops other apps from opening.{" "}
                    <a className="reg-link" href={window.location.href} target="_blank" rel="noopener noreferrer">
                      Open it in the browser
                    </a>
                  </p>
                )}
                <details>
                  <summary>Advanced set-up</summary>
                  <p>
                    After a sale, Square sends you back to this web address. It has to match the one saved in your
                    Square developer account, on the page called “Point of Sale API”.
                  </p>
                  <div className="reg-addr">{posCallbackUrl}</div>
                  <div className="reg-chips">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(posCallbackUrl);
                        say("Address copied.");
                      }}
                    >
                      Copy
                    </button>
                    <button type="button" onClick={() => handleUpdateCallbackOverride(window.location.origin)}>
                      This site's address
                    </button>
                    <button type="button" onClick={() => handleUpdateCallbackOverride(window.location.origin + "/")}>
                      With a slash at the end
                    </button>
                    <button type="button" onClick={() => handleUpdateCallbackOverride("https://hookandchain.co")}>
                      hookandchain.co
                    </button>
                    {customCallbackOverride && (
                      <button type="button" onClick={() => handleUpdateCallbackOverride("")}>
                        Back to the usual one
                      </button>
                    )}
                  </div>
                  <div className="reg-linkrow">
                    <input
                      ref={callbackInputRef}
                      className="reg-field"
                      aria-label="Another address"
                      placeholder="Or paste the exact address"
                      defaultValue={customCallbackOverride}
                    />
                    <button
                      type="button"
                      className="reg-second"
                      onClick={() => handleUpdateCallbackOverride(callbackInputRef.current?.value || "")}
                    >
                      Save
                    </button>
                  </div>
                  <button type="button" className="reg-link reg-quiet--row" onClick={openCardReaderHelp}>
                    Check this device
                  </button>
                </details>
              </div>
            )}

            {helpOpen === "remote" && (
              <div className="reg-panel">
                <StudioRemoteInvoice
                  cartData={{
                    cartItems: cart.map(c => ({
                      item: {
                        id: c.item.id,
                        name: c.item.name,
                        ...(c.item.material ? { material: c.item.material } : {}),
                        retailPrice: c.item.retailPrice ?? c.item.price ?? 0,
                        price: c.item.retailPrice ?? c.item.price ?? 0
                      },
                      quantity: c.quantity
                    })),
                    totalAmount: cartTotal,
                    customerDetails: {
                      name: customerName.trim() || "Patron",
                      email: customerEmail.trim() || ""
                    },
                    orderType: isDeposit ? "Bespoke Commission Deposit" : "Pop-Up Market Remote Sale",
                    notes: `Market: ${marketName}`
                  }}
                  showToast={say}
                />
              </div>
            )}
          </form>
        </>
      )}

      {/* The Square app has the sale: did the payment go through? */}
      {awaitingSince !== null && !paid && (
        <>
          <div className="reg-veil" />
          <section className="reg-sheet" data-testid="register-waiting" role="dialog" aria-modal="true" aria-label="Did the payment go through?">
            <div className="reg-wait">
              <h2>Did the payment go through?</h2>
              <p>
                {waitingSale
                  ? `${money(waitingSale.cartTotal)} for ${saleCountLabel(waitingSale.cart)} went to the Square app.`
                  : "This sale went to the Square app."}{" "}
                Answer once the customer has paid.
              </p>
              <button type="button" className="reg-charge reg-charge--full" data-testid="register-waiting-yes" onClick={answerPaidInSquare}>
                Yes, it was paid
              </button>
              <button type="button" className="reg-second" data-testid="register-waiting-no" onClick={answerNotPaid}>
                No, go back
              </button>
              <button type="button" className="reg-quiet" onClick={openSquareAgain}>
                Open the Square app again
              </button>
            </div>
          </section>
        </>
      )}

      {/* Change a bag on this register */}
      {editingItem && (
        <>
          <div className="reg-veil" onClick={() => setEditingItem(null)} />
          <form
            className="reg-sheet"
            data-testid="register-edit"
            role="dialog"
            aria-modal="true"
            aria-label="Change bag"
            onSubmit={handleSaveEdit}
          >
            <div className="reg-sheet-h">
              <div className="reg-sheet-t" role="heading" aria-level={2}>
                Change bag
              </div>
              <button type="button" className="reg-icon" aria-label="Close" onClick={() => setEditingItem(null)}>
                <X size={22} />
              </button>
            </div>
            <p className="reg-note">
              This changes the bag on this register only, until you leave it. To change it for good, or to add stock,
              use Ready-made bags.
            </p>
            <div className="reg-form">
              <label>
                Name
                <input
                  className="reg-field"
                  value={editingItem.name}
                  onChange={e => setEditingItem({ ...editingItem, name: e.target.value })}
                />
              </label>
              <label>
                Price
                <input
                  className="reg-field"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  value={editingItem.retailPrice ?? editingItem.price ?? 0}
                  onChange={e => {
                    const val = Math.max(0, Number(e.target.value) || 0);
                    setEditingItem({ ...editingItem, retailPrice: val, price: val });
                  }}
                />
              </label>
              <label>
                How many you have with you
                <input
                  className="reg-field"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  max={editingShopCount}
                  step="1"
                  disabled={editingShopCount <= 0}
                  value={editingItem.stock ?? editingItem.Current_Stock ?? 0}
                  onChange={e => {
                    const val = Math.max(0, Math.min(Math.floor(Number(e.target.value) || 0), editingShopCount));
                    setEditingItem({ ...editingItem, stock: val, Current_Stock: val });
                  }}
                />
                <span>
                  {editingShopCount <= 0
                    ? "The shop has this bag as sold out. Add stock under Ready-made bags."
                    : `The shop has ${editingShopCount}. Set it to 0 to hide a bag you did not bring.`}
                </span>
              </label>
            </div>
            <button type="submit" className="reg-charge reg-charge--full reg-pay-go">
              Save
            </button>
            {bagEdits[editingItem.id] && (
              <button type="button" className="reg-quiet reg-quiet--row" onClick={undoBagEdit}>
                Back to the shop's price and count
              </button>
            )}
          </form>
        </>
      )}

      {/* New market */}
      {isQuickAddMarketOpen && (
        <>
          <div className="reg-veil" onClick={() => setIsQuickAddMarketOpen(false)} />
          <form
            className="reg-sheet"
            data-testid="register-new-market"
            role="dialog"
            aria-modal="true"
            aria-label="New market"
            onSubmit={handleQuickAddMarket}
          >
            <div className="reg-sheet-h">
              <div className="reg-sheet-t" role="heading" aria-level={2}>
                New market
              </div>
              <button type="button" className="reg-icon" aria-label="Close" onClick={() => setIsQuickAddMarketOpen(false)}>
                <X size={22} />
              </button>
            </div>
            <p className="reg-note">Sales you ring up are saved under this market.</p>
            <div className="reg-form">
              <label>
                Market name
                <input
                  className="reg-field"
                  required
                  autoFocus
                  placeholder="Quarterly Market"
                  value={quickMarketName}
                  onChange={(e) => setQuickMarketName(e.target.value)}
                />
              </label>
              <label>
                Where (optional)
                <input
                  className="reg-field"
                  placeholder="Quarterly Coffee, Dallas"
                  value={quickMarketLocation}
                  onChange={(e) => setQuickMarketLocation(e.target.value)}
                />
              </label>
            </div>
            <button
              type="submit"
              className="reg-charge reg-charge--full reg-pay-go"
              disabled={isSavingQuickMarket || !quickMarketName.trim()}
            >
              {isSavingQuickMarket ? "Saving…" : "Add market"}
            </button>
          </form>
        </>
      )}

      {/* Card reader help: for when the Square app will not open */}
      {showDiagnosticsModal && diagnosticsReport && (
        <>
          <div className="reg-veil" onClick={() => setShowDiagnosticsModal(false)} />
          <section className="reg-sheet" data-testid="register-reader-help" role="dialog" aria-modal="true" aria-label="Card reader help">
            <div className="reg-sheet-h">
              <div className="reg-sheet-t" role="heading" aria-level={2}>
                Card reader help
              </div>
              <button type="button" className="reg-icon" aria-label="Close" onClick={() => setShowDiagnosticsModal(false)}>
                <X size={22} />
              </button>
            </div>
            <p className="reg-note">
              Tap to pay opens the Square app on this phone or tablet. If it will not open, these checks help find why.
            </p>

            <div className="reg-facts">
              <div>
                <span>This device</span>
                <b>{diagnosticsReport.detectedEnvironment}</b>
              </div>
              <div>
                <span>Opened</span>
                <b>{diagnosticsReport.isIframe ? "Inside a preview" : "In the browser"}</b>
              </div>
            </div>

            {diagnosticsReport.recommendations.length > 0 && (
              <div className="reg-alert reg-alert--note">
                <strong>Things to check</strong>
                <ul>
                  {diagnosticsReport.recommendations.map((rec, i) => (
                    <li key={i}>{rec}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="reg-lab">Try opening the Square app</div>
            <div className="reg-panel-btns">
              <button type="button" className="reg-second" onClick={() => triggerTopLevelDeepLink(diagnosticsReport.iosDeepLink)}>
                On iPhone or iPad
              </button>
              <button type="button" className="reg-second" onClick={() => triggerTopLevelDeepLink(diagnosticsReport.androidDeepLink)}>
                On Android
              </button>
            </div>
            <p className="reg-hint">
              If Square opens and shows the amount, the link works. Cancel there, or nothing here is marked sold.
            </p>

            {diagnosticsReport.isIframe && (
              <p className="reg-hint">
                This page is open inside a preview, which stops other apps from opening.{" "}
                <a className="reg-link" href={window.location.href} target="_blank" rel="noopener noreferrer">
                  Open it in the browser
                </a>
              </p>
            )}

            <div className="reg-lab">Where Square sends you back</div>
            <div className="reg-addr">{posCallbackUrl}</div>
            <div className="reg-chips">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(posCallbackUrl);
                  say("Address copied.");
                }}
              >
                Copy
              </button>
              <button type="button" onClick={() => handleUpdateCallbackOverride(window.location.origin)}>
                This site's address
              </button>
              <button type="button" onClick={() => handleUpdateCallbackOverride(window.location.origin + "/")}>
                With a slash at the end
              </button>
              <button type="button" onClick={() => handleUpdateCallbackOverride("https://hookandchain.co")}>
                hookandchain.co
              </button>
            </div>
            <p className="reg-hint">
              It has to match the address saved in your Square developer account, on the page called “Point of Sale API”.
            </p>

            <details className="reg-fold">
              <summary>Technical details</summary>
              <pre>
                {JSON.stringify(
                  {
                    timestamp: diagnosticsReport.timestamp,
                    userAgent: diagnosticsReport.userAgent,
                    platform: diagnosticsReport.platform,
                    screen: `${diagnosticsReport.screenWidth}x${diagnosticsReport.screenHeight}`,
                    maxTouchPoints: diagnosticsReport.maxTouchPoints,
                    clientId: squareClientId,
                    callbackUrl: posCallbackUrl
                  },
                  null,
                  2
                )}
              </pre>
            </details>
          </section>
        </>
      )}

      {/* Paid */}
      {paid && (
        <section className="reg-paid" data-testid="register-paid" role="dialog" aria-modal="true" aria-label="Sale">
          {paid.status === "saving" && (
            <>
              <span className="reg-ok reg-ok--wait">
                <Loader2 size={38} className="reg-spin" />
              </span>
              <h2>Saving the sale…</h2>
              <p>{money(paid.total)} through the Square app. Marking the bags sold.</p>
            </>
          )}
          {paid.status === "saved" && (
            <>
              <span className="reg-ok">
                <Check size={46} strokeWidth={2.6} />
              </span>
              <h2>Paid {money(paid.total)}</h2>
              <p>{paid.message}</p>
              <button type="button" className="reg-charge" data-testid="register-new-sale" autoFocus onClick={() => setPaid(null)}>
                New sale
              </button>
              <button
                type="button"
                className="reg-quiet"
                data-testid="register-paid-back"
                onClick={() => {
                  setPaid(null);
                  onExit?.();
                }}
              >
                Back to studio
              </button>
            </>
          )}
          {paid.status === "failed" && (
            <>
              <span className="reg-ok reg-ok--bad">
                <TriangleAlert size={40} />
              </span>
              <h2>Not saved yet</h2>
              <p role="alert">
                {saleErrorInWords(paid.reason)} If Square took the {money(paid.total)}, save the sale here so the bags
                are not sold twice.
              </p>
              <button type="button" className="reg-charge" onClick={() => saveSquareAppSale(paid.sale)}>
                Try again
              </button>
              <p className="reg-paid-small">
                Still not saving? Mark the bags sold out under Ready-made bags.
              </p>
              <button type="button" className="reg-quiet" onClick={() => setPaid(null)}>
                Back to the sale
              </button>
            </>
          )}
        </section>
      )}

      {notice && (
        <div className="reg-toast" role="status" data-testid="register-notice" key={notice.key}>
          <span>{notice.text}</span>
          <button type="button" aria-label="Dismiss" onClick={() => setNotice(null)}>
            <X size={16} />
          </button>
        </div>
      )}
    </section>
  );

  if (typeof document === "undefined") return null;
  return createPortal(layer, document.body);
};

// Global initializer for atelier toolbelt and staging triggers
declare global {
  interface Window {
    MarketsRegisterManager: typeof MarketsRegisterManager;
    renderMarketsRegister: (containerOrId?: string | HTMLElement, props?: any) => void;
    renderMarketsRegisterManager: (containerOrId?: string | HTMLElement, props?: any) => void;
  }
}

window.renderMarketsRegister = function (containerOrId?: string | HTMLElement, props: any = {}) {
  let isStandaloneModal = false;
  let el: HTMLElement | null = null;
  if (typeof containerOrId === "string") {
    el = document.getElementById(containerOrId);
  } else if (containerOrId instanceof HTMLElement) {
    el = containerOrId;
  }
  if (!el) {
    isStandaloneModal = true;
    el = document.getElementById("hc-markets-register-root");
    if (!el) {
      el = document.createElement("div");
      el.id = "hc-markets-register-root";
      document.body.appendChild(el);
    }
  }
  const target = el as HTMLElement & { _reactRoot?: ReactDOM.Root };
  if (!target._reactRoot) {
    target._reactRoot = ReactDOM.createRoot(target);
  }
  target._reactRoot.render(
    React.createElement(MarketsRegisterManager, {
      ...props,
      isModal: isStandaloneModal || props.isModal,
      onExit: () => {
        if (props.onExit) {
          props.onExit();
        }
        if (isStandaloneModal && target._reactRoot) {
          target._reactRoot.unmount();
          delete target._reactRoot;
          if (el && el.parentNode) {
            el.parentNode.removeChild(el);
          }
        }
      }
    })
  );
};
window.renderMarketsRegisterManager = window.renderMarketsRegister;
window.MarketsRegisterManager = MarketsRegisterManager;

export default MarketsRegisterManager;
