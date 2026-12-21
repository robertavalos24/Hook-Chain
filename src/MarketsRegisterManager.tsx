import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import ReactDOM from "react-dom/client";
import { createPortal } from "react-dom";
import { initializeSquarePayments } from "./utils/squarePayment";
import { 
  Package, 
  Trash2, 
  Edit2, 
  History, 
  Search, 
  ShoppingCart, 
  Layers, 
  Plus, 
  Minus, 
  Tag, 
  Sparkles,
  ArrowLeft,
  Smartphone,
  CreditCard,
  Banknote,
  X,
  Tablet,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  RefreshCw,
  Store,
  MapPin,
  ExternalLink,
  ChevronRight,
  SlidersHorizontal,
  AlertTriangle,
  Activity,
  Compass,
  Settings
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

// Custom Handcrafted Artisan Slow-Fashion Bag SVG Icon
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
  showToast: (msg: string) => void;
}

export const StudioRemoteInvoice: React.FC<StudioRemoteInvoiceProps> = ({ cartData, showToast }) => {
  const [isGenerating, setIsGenerating] = useState(false);
  const [paymentLink, setPaymentLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const generateSquareLink = async () => {
    if (!cartData.totalAmount || cartData.totalAmount <= 0) {
      showToast("❌ Cannot generate invoice for empty cart.");
      return;
    }
    setIsGenerating(true);
    try {
      const response = await fetch('/api/square/create-payment-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cartData),
      });
      
      const data = await response.json();
      if (!response.ok || !data.url) {
        throw new Error(data.error || "Failed to generate payment link");
      }
      
      setPaymentLink(data.url);
      showToast("✅ Square checkout link generated & saved to pending orders.");
    } catch (error: any) {
      console.error('Link Generation Failed:', error);
      showToast(`❌ ${error.message || "Failed to generate payment link."}`);
    } finally {
      setIsGenerating(false);
    }
  };

  const copyToClipboard = () => {
    if (paymentLink) {
      navigator.clipboard.writeText(paymentLink);
      setCopied(true);
      showToast("📋 Link copied to clipboard!");
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="mt-4 pt-4 border-t border-[#1C1917]/10">
      <div className="flex items-center justify-between mb-2">
        <h4 className="text-sm text-[#1C1917]/80">
          Customer not here? Send them a pay link
        </h4>
      </div>
      
      {!paymentLink ? (
        <button
          type="button"
          onClick={generateSquareLink}
          disabled={isGenerating || cartData.totalAmount <= 0}
          className="w-full py-3 px-4 rounded-xl text-sm font-medium transition-all duration-200 border border-[#1C1917]/20 bg-[#FAF8F5] text-[#1C1917] hover:bg-[#1C1917] hover:text-[#FAF8F5] disabled:opacity-40 disabled:cursor-not-allowed min-h-[44px] flex items-center justify-center gap-2 cursor-pointer"
        >
          {isGenerating ? (
            <span>Making the link…</span>
          ) : (
            <span>Make a pay link to send</span>
          )}
        </button>
      ) : (
        <div className="bg-[#FAF8F5] border border-[#1C1917]/10 rounded-2xl p-3.5 flex flex-col space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-[#1C1917]/80 font-bold">
              Saved as waiting for payment. Send this link:
            </span>
            <button
              type="button"
              onClick={() => setPaymentLink(null)}
              className="text-[10px] font-mono text-[#1C1917]/40 hover:text-rose-600 underline cursor-pointer"
            >
              Reset
            </button>
          </div>
          <div className="flex items-center gap-2">
            <input 
              type="text" 
              readOnly 
              value={paymentLink} 
              className="flex-grow bg-white border border-[#1C1917]/15 rounded-xl px-3 py-2 text-xs font-mono text-[#1C1917] focus:outline-none select-all min-h-[40px]"
            />
            <button 
              type="button"
              onClick={copyToClipboard}
              className="px-3 py-2 rounded-xl bg-[#1C1917] text-white hover:bg-[#7A5D33] transition-colors min-h-[40px] flex items-center justify-center gap-1 text-xs font-mono font-bold cursor-pointer shrink-0"
              title="Copy checkout link to clipboard"
            >
              {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
              <span>{copied ? "Copied" : "Copy"}</span>
            </button>
          </div>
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

export const MarketsRegisterManager: React.FC<{
  onExit?: () => void;
  isModal?: boolean;
  catalogMaterials?: any[];
  activeReadyMadeBags?: any[];
}> = ({ onExit, isModal = false, catalogMaterials = [], activeReadyMadeBags = [] }) => {
  // POS Register Mode: Market Pop-up vs Studio In-Person Sales
  const [registerMode, setRegisterMode] = useState<"market" | "studio">("market");

  const [marketName, setMarketName] = useState<string>("Dallas Atelier Market");
  const [marketId, setMarketId] = useState<string>("market-local");
  const [markets, setMarkets] = useState<StudioMarket[]>([]);

  // Quick Add Market Modal
  const [isQuickAddMarketOpen, setIsQuickAddMarketOpen] = useState(false);
  const [quickMarketName, setQuickMarketName] = useState("");
  const [quickMarketLocation, setQuickMarketLocation] = useState("");
  const [isSavingQuickMarket, setIsSavingQuickMarket] = useState(false);

  const [inventory, setInventory] = useState<BagItem[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [showOutOfStock, setShowOutOfStock] = useState(false);
  const [squareConfig, setSquareConfig] = useState<{applicationId?: string, locationId?: string, environment?: string} | null>(null);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [customDiscount, setCustomDiscount] = useState<number>(0);
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [isDeposit, setIsDeposit] = useState(false);
  
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [lastFailedTender, setLastFailedTender] = useState<string>("square_link");
  const [generatedCheckoutUrl, setGeneratedCheckoutUrl] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState<BagItem | null>(null);
  const [isOfflineMode, setIsOfflineMode] = useState(!navigator.onLine);
  const [offlineQueue, setOfflineQueue] = useState<any[]>([]);

  // Payment Tender & Square Web Payments SDK State (Zero Cash Policy: Tap to Pay, Square Link, Manual Card)
  const [tenderMethod, setTenderMethod] = useState<"app_switch" | "square_link" | "card">(() => {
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

  // Responsive Device & Layout Viewport Tracking (iPad / Tablet >= 768px vs iPhone Mobile < 768px)
  const [isTabletView, setIsTabletView] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      return window.innerWidth >= 768;
    }
    return true;
  });

  // Mobile Single-Column Tab state (< 768px)
  const [mobileTab, setMobileTab] = useState<"catalog" | "cart">("catalog");
  const [isMobileCartDrawerOpen, setIsMobileCartDrawerOpen] = useState<boolean>(false);
  const [isMarketDrawerOpen, setIsMarketDrawerOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [showQuickAdd, setShowQuickAdd] = useState<boolean>(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Viewport resize listener for dynamic layout adaptation
  useEffect(() => {
    const handleResize = () => {
      const isTablet = window.innerWidth >= 768;
      setIsTabletView(isTablet);
      if (isTablet) {
        setIsMobileCartDrawerOpen(false);
      }
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);
  
  // Real-time toast notifications
  const showToast = (msg: string) => {
    if (typeof window !== "undefined" && (window as any).HookAndChainToast) {
      (window as any).HookAndChainToast.show(msg);
    } else {
      console.log(msg);
    }
  };

  const fetchInventory = useCallback(async () => {
    // The desk's active list is the same in-stock count as the dashboard, in both register modes.
    let bagDocs: any[] = sellableRegisterBags(activeReadyMadeBags);
    if (bagDocs.length === 0) {
      bagDocs = sellableRegisterBags(catalogMaterials);
    }

    if (bagDocs.length === 0) {
      try {
        const res = await fetch("/api/bags");
        if (res.ok) {
          const data = await res.json();
          const sellable = sellableRegisterBags(Array.isArray(data?.data) ? data.data : []);
          if (sellable.length > 0) {
            bagDocs = sellable;
          }
        }
      } catch (err) {
        console.warn("Primary live bags fetch error:", err);
      }
    }

    if (bagDocs.length === 0) {
      try {
        const res = await fetch("/api/materials");
        if (res.ok) {
          const data = await res.json();
          const items = Array.isArray(data.data) ? data.data : (Array.isArray(data) ? data : []);
          const matched = sellableRegisterBags(items);
          if (matched.length > 0) {
            bagDocs = matched;
          }
        }
      } catch (err) {
        console.warn("Secondary materials fetch error:", err);
      }
    }

    // 4. Fallback: Local storage cache if offline
    if (bagDocs.length === 0) {
      try {
        const stored = JSON.parse(localStorage.getItem("hc_materials") || "[]");
        const readyMade = sellableRegisterBags(stored);
        if (readyMade.length > 0) {
          bagDocs = readyMade;
        }
      } catch (e) {}
    }

    if (bagDocs.length > 0) {
      const mapped = bagDocs.map(mapFirestoreBagToItem);
      setInventory(mapped);
    }
  }, [catalogMaterials, activeReadyMadeBags]);

  useEffect(() => {
    fetchInventory();

    const handleSync = () => fetchInventory();
    window.addEventListener("hc_inventory_sync_requested", handleSync);

    // Subscribe to Firestore markets in real-time
    const unsubscribeMarkets = subscribeToMarkets(
      (firestoreMarkets) => {
        if (Array.isArray(firestoreMarkets) && firestoreMarkets.length > 0) {
          setMarkets(firestoreMarkets);
          // If no market currently selected or using fallback, select the first active/upcoming
          setMarketId((prevId) => {
            const exists = firestoreMarkets.some((m) => String(m.id) === String(prevId));
            if (!exists || prevId === "market-local") {
              const activeOrUpcoming =
                firestoreMarkets.find((m) => m.status === "active" || m.status === "confirmed" || m.status === "upcoming") ||
                firestoreMarkets[0];
              setMarketName(activeOrUpcoming.name);
              return activeOrUpcoming.id;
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
    
    // Handle Square POS App Switch Callback (iOS data JSON & Android Intent parameters)
    const urlParams = new URLSearchParams(window.location.search);
    const dataParam = urlParams.get('data');
    const androidTxId = urlParams.get('com.squareup.pos.SERVER_TRANSACTION_ID') || urlParams.get('com.squareup.pos.CLIENT_TRANSACTION_ID');
    const androidError = urlParams.get('com.squareup.pos.ERROR_CODE') || urlParams.get('com.squareup.pos.ERROR_DESCRIPTION');

    let isSuccess = false;
    let errorMessage: string | null = null;

    if (dataParam) {
      try {
        const decoded = JSON.parse(decodeURIComponent(dataParam));
        if (decoded.error_code) {
          errorMessage = decoded.error_code;
        } else if (decoded.transaction_id || decoded.client_transaction_id) {
          isSuccess = true;
        }
      } catch(e) {
        console.error("Failed to parse Square iOS callback", e);
      }
    } else if (androidTxId) {
      isSuccess = true;
    } else if (androidError) {
      errorMessage = androidError;
    }

    if (errorMessage) {
      showToast("❌ Square POS Notice: " + errorMessage);
      localStorage.removeItem('hc_pending_pos_cart');
      const newUrl = window.location.pathname + window.location.hash;
      window.history.replaceState({}, document.title, newUrl);
    } else if (isSuccess) {
      showToast("✅ Tap Payment Successful via Square POS!");
      const pendingStr = localStorage.getItem('hc_pending_pos_cart');
      if (pendingStr) {
        try {
          const pending = JSON.parse(pendingStr);
          fetch("/api/pos/checkout", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              cart: pending.cart,
              amount: pending.cartTotal,
              tenderType: "SQUARE_POS",
              marketId: pending.marketId,
              marketName: pending.marketName,
              customerName: pending.customerName || "Walk-up Patron",
              customerEmail: pending.customerEmail || ""
            })
          }).then(res => res.json()).then(data => {
            if (data.success) {
              showToast("✅ Inventory atomically decremented in Firestore.");
              window.dispatchEvent(new CustomEvent("hc_inventory_sync_requested"));
              fetchInventory();
            }
          }).catch(e => console.error(e));
        } catch (_) {}
        localStorage.removeItem('hc_pending_pos_cart');
      }
      const newUrl = window.location.pathname + window.location.hash;
      window.history.replaceState({}, document.title, newUrl);
    }
    
    const handleOnline = () => setIsOfflineMode(false);
    const handleOffline = () => setIsOfflineMode(true);
    
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    
    return () => {
      unsubscribeMarkets();
      window.removeEventListener("hc_inventory_sync_requested", handleSync);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [fetchInventory]);

  const handleQuickAddMarket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickMarketName.trim()) return;
    setIsSavingQuickMarket(true);
    try {
      const newId = await addFirestoreMarket({
        name: quickMarketName.trim(),
        venueAddress: quickMarketLocation.trim(),
        location: quickMarketLocation.trim(),
        status: 'active',
        startDate: new Date().toISOString().split('T')[0]
      });
      setMarketId(newId);
      setMarketName(quickMarketName.trim());
      setQuickMarketName('');
      setQuickMarketLocation('');
      setIsQuickAddMarketOpen(false);
      showToast(`✅ Created market "${quickMarketName.trim()}" and set as active.`);
    } catch (err: any) {
      showToast(`❌ Failed to add market: ${err.message || 'Please retry.'}`);
    } finally {
      setIsSavingQuickMarket(false);
    }
  };

  const addToCart = (item: BagItem) => {
    const availableStock = item.stock ?? item.Current_Stock ?? 1;
    setCart(prev => {
      const existing = prev.find(c => c.item.id === item.id);
      if (existing) {
        if (existing.quantity >= availableStock && !item.isCustom) {
          showToast(`⚠️ Only ${availableStock} available in stock.`);
          return prev;
        }
        return prev.map(c => c.item.id === item.id ? { ...c, quantity: c.quantity + 1 } : c);
      }
      return [...prev, { item, quantity: 1 }];
    });
    showToast(`Added ${item.name} to cart.`);
  };

  const updateCartQuantity = (id: string, qty: number) => {
    if (qty <= 0) {
      setCart(prev => prev.filter(c => c.item.id !== id));
      return;
    }
    setCart(prev => prev.map(c => {
      if (c.item.id === id) {
        const availableStock = c.item.stock ?? c.item.Current_Stock ?? 1;
        if (qty > availableStock && !c.item.isCustom) {
          showToast(`⚠️ Only ${availableStock} available in stock.`);
          return { ...c, quantity: availableStock };
        }
        return { ...c, quantity: qty };
      }
      return c;
    }));
  };

  const cartSubtotal = useMemo(() => {
    return cart.reduce((sum, c) => {
      const itemPrice = c.item.retailPrice ?? c.item.price ?? 0;
      return sum + (itemPrice * c.quantity);
    }, 0);
  }, [cart]);

  const cartTotal = useMemo(() => {
    return Math.max(0, cartSubtotal - customDiscount);
  }, [cartSubtotal, customDiscount]);

  const totalItems = useMemo(() => {
    return cart.reduce((sum, c) => sum + c.quantity, 0);
  }, [cart]);

  // Mount Square Web Payments SDK card field when Review & Pay modal opens with Card tender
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

  // Robust Mobile Platform Detection (iPhone/iPad/Android)
  const checkIsIOS = () => {
    if (typeof navigator === 'undefined') return false;
    return /iPad|iPhone|iPod/.test(navigator.userAgent) || 
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  };

  const checkIsAndroid = () => {
    if (typeof navigator === 'undefined') return false;
    return /Android/i.test(navigator.userAgent);
  };

  const checkIsMobile = () => {
    return checkIsIOS() || checkIsAndroid();
  };

  // Square Web Callback URL calculation & custom override support
  const [customCallbackOverride, setCustomCallbackOverride] = useState<string>(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem('hc_square_callback_override') || '';
    }
    return '';
  });
  const [showCallbackSettings, setShowCallbackSettings] = useState(false);

  // Deep Link Calculation for Square Point of Sale (iOS & Android)
  const squareClientId = squareConfig?.applicationId || (import.meta as any).env?.VITE_SQUARE_APPLICATION_ID || "sq0idp--I9qLq50ZolZ57tjVR_a6A";
  
  // Clean, deterministic callback URL matching Square Developer Portal requirements
  const posCallbackUrl = useMemo(() => {
    if (customCallbackOverride.trim()) {
      return customCallbackOverride.trim();
    }
    if (typeof window === "undefined") return "";
    // Default to clean origin without trailing slash (e.g. https://ais-dev-...run.app)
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

  // Launch Native Square POS App Switch (Phone Tap to Pay) or Square Web Checkout Link
  const triggerSquareCheckout = async (targetMode: "link" | "app_switch" = "app_switch") => {
    if (cart.length === 0) return;
    setPaymentError(null);
    setLastFailedTender(targetMode === "app_switch" ? "app_switch" : "square_link");

    const activeOrigin = registerMode === "market" ? "Market_POS" : "Studio_In_Person";
    const activeMarketName = registerMode === "market" ? marketName : "Dallas Atelier Studio (In-Person)";
    const activeMarketId = registerMode === "market" ? marketId : "studio-in-person";

    if (targetMode === "app_switch") {
      try {
        localStorage.setItem('hc_pending_pos_cart', JSON.stringify({
          cart,
          cartTotal,
          marketId: activeMarketId,
          marketName: activeMarketName,
          origin: activeOrigin,
          customerName: customerName.trim() || "Walk-up Patron",
          customerEmail: customerEmail.trim() || ""
        }));
      } catch (_) {}

      showToast("📱 Launching Square POS App...");

      if (isInsideIframe) {
        showToast("⚠️ Note: Preview iframe may block app-switching. Use 'Open in Safari' if needed.");
      }

      if (checkIsAndroid()) {
        triggerTopLevelDeepLink(androidDeepLinkUrl);
      } else {
        triggerTopLevelDeepLink(iosDeepLinkUrl);
      }
      return;
    }

    // UNIVERSAL SQUARE WEB CHECKOUT LINK (Mobile Phone & Desktop PC)
    try {
      setIsProcessing(true);
      showToast("⚡ Generating secure Square payment link...");

      const res = await fetch("/api/square/create-payment-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cartItems: cart.map(c => ({
            item: {
              id: c.item.id,
              name: c.item.name,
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
        throw new Error(responseText || "Server returned non-JSON response.");
      }

      const checkoutUrl = data.url || data.paymentLink || data.checkoutUrl;
      if (!res.ok || !data.success || !checkoutUrl) {
        throw new Error(data.error || "Failed to create Square checkout link.");
      }

      // Save pending cart for post-checkout inventory sync
      try {
        localStorage.setItem('hc_pending_pos_cart', JSON.stringify({
          cart,
          cartTotal,
          marketId: activeMarketId,
          marketName: activeMarketName,
          origin: activeOrigin,
          customerName: customerName.trim() || "Walk-up Patron",
          customerEmail: customerEmail.trim() || ""
        }));
      } catch (_) {}

      setGeneratedCheckoutUrl(checkoutUrl);

      // Open in window or redirect
      window.location.assign(checkoutUrl);
    } catch (err: any) {
      console.error("Square checkout error:", err);
      const msg = err.message || "Could not generate Square checkout link.";
      setPaymentError(msg);
      setLastFailedTender("square_link");
      showToast("❌ " + msg);
    } finally {
      setIsProcessing(false);
    }
  };

  // Re-trigger payment without page reload
  const handleRetryPayment = async () => {
    setPaymentError(null);
    if (tenderMethod === "square_link" || lastFailedTender === "square_link") {
      await triggerSquareCheckout("link");
    } else if (tenderMethod === "app_switch" || lastFailedTender === "app_switch") {
      await triggerSquareCheckout("app_switch");
    } else {
      await handleRingUp();
    }
  };

  const handleRingUp = async (e?: React.FormEvent) => {
    if (e && e.preventDefault) e.preventDefault();
    if (cart.length === 0) return;
    setPaymentError(null);

    // If Square Link or App Switch tender, delegate to triggerSquareCheckout
    if (tenderMethod === "square_link") {
      await triggerSquareCheckout("link");
      return;
    }
    if (tenderMethod === "app_switch") {
      await triggerSquareCheckout("app_switch");
      return;
    }

    setIsProcessing(true);
    setLastFailedTender(tenderMethod);

    try {
      let sourceId: string | undefined = undefined;

      if (tenderMethod === "card") {
        if (!posCardInstance) {
          throw new Error("Square secure card field is initializing. Please wait a moment.");
        }
        const tokenResult = await posCardInstance.tokenize();
        if (tokenResult.status !== "OK") {
          const errMsg = tokenResult.errors
            ? tokenResult.errors.map((err: any) => err.message).join(" ")
            : `Tokenization failed: ${tokenResult.status}`;
          throw new Error(errMsg);
        }
        sourceId = tokenResult.token;
      }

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

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Payment and atomic inventory lock failed.");
      }

      showToast(`✅ Sale Complete! Order #${data.orderId.slice(-6)} • Stock updated atomically.`);

      // Update local state inventory with new stocks
      if (Array.isArray(data.decrementedItems)) {
        setInventory(prev => prev.map(invItem => {
          const dec = data.decrementedItems.find((d: any) => d.id === invItem.id);
          if (dec) {
            return { 
              ...invItem, 
              stock: dec.newStock, 
              Current_Stock: dec.newStock 
            };
          }
          return invItem;
        }));
      }

      // Reset cart and checkout modal
      setCart([]);
      setCustomDiscount(0);
      setCustomerName("");
      setCustomerEmail("");
      setIsCheckoutOpen(false);
      setIsMobileCartDrawerOpen(false);

      // Trigger global inventory sync
      window.dispatchEvent(new CustomEvent("hc_inventory_sync_requested"));
      fetchInventory();
    } catch (err: any) {
      console.error("POS Checkout error:", err);
      const msg = err.message || "Failed to process sale.";
      setPaymentError(msg);
      showToast("❌ " + msg);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    const finalPrice = Number(editingItem.retailPrice ?? editingItem.price ?? 0);
    const finalStock = Number(editingItem.stock ?? editingItem.Current_Stock ?? 0);
    const updated: BagItem = {
      ...editingItem,
      retailPrice: finalPrice,
      price: finalPrice,
      stock: finalStock,
      Current_Stock: finalStock
    };
    setInventory(prev => prev.map(item => item.id === updated.id ? updated : item));
    setEditingItem(null);
    showToast(`Updated ${updated.name}`);
  };

  const filteredInventory = useMemo(() => {
    return inventory.filter(item => {
      const currentStock = item.stock ?? item.Current_Stock ?? 0;
      const matchesStock = showOutOfStock || currentStock > 0;
      if (!matchesStock) return false;
      if (!searchQuery.trim()) return true;
      return item.name.toLowerCase().includes(searchQuery.trim().toLowerCase());
    });
  }, [inventory, showOutOfStock, searchQuery]);

  // Shared Cart Panel Component (Used in iPad sticky column AND iPhone bottom drawer/tab)
  const renderCartPanel = (isDrawer = false) => (
    <div className={`flex flex-col h-full ${isDrawer ? 'p-4 sm:p-5' : 'bg-white rounded-2xl p-5 shadow-sm border border-[#1C1917]/10'}`}>
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#1C1917]/10">
        <div className="flex items-center gap-2">
          <ShoppingCart size={18} className="text-[#7A5D33] shrink-0" aria-hidden="true" />
          <div>
            <h3 className="font-serif text-xl text-[#1C1917] leading-none">Cart</h3>
            <p className="text-xs text-[#1C1917]/60 mt-1">
              {totalItems === 0 ? 'Nothing added yet' : `${totalItems} ${totalItems === 1 ? 'item' : 'items'}`}
            </p>
          </div>
        </div>
        {cart.length > 0 && (
          <button
            type="button"
            onClick={() => setCart([])}
            className="text-xs font-mono font-medium text-rose-700 hover:text-rose-900 transition-colors py-1 px-2.5 rounded-lg hover:bg-rose-50 cursor-pointer min-h-[36px]"
          >
            Clear cart
          </button>
        )}
      </div>

      {/* Cart Items List with tactile touch targets */}
      <div className="bg-[#FAF8F5] rounded-xl border border-[#1C1917]/10 min-h-[160px] p-3 flex flex-col mb-4 flex-1">
        {cart.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-[#1C1917]/40 py-10 space-y-2">
            <Package size={36} className="opacity-25 stroke-1" />
            <p className="text-sm text-[#1C1917]/70 text-center max-w-[220px]">
              Tap a bag to add it, or add a custom piece.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[42vh] overflow-y-auto pr-1">
            {cart.map(c => {
              const price = c.item.retailPrice ?? c.item.price ?? 0;
              return (
                <div key={c.item.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 bg-white p-3 rounded-xl border border-[#1C1917]/10 shadow-xs">
                  <div className="flex-1 min-w-[8rem]">
                    <div className="font-medium text-[#1C1917] text-sm leading-snug">{c.item.name}</div>
                    <div className="text-xs text-[#1C1917]/60 mt-0.5 tabular-nums">
                      {c.quantity > 1 ? <>${price.toFixed(2)} each, <strong className="text-[#1C1917]">${(price * c.quantity).toFixed(2)}</strong></> : <strong className="text-[#1C1917]">${price.toFixed(2)}</strong>}
                    </div>
                  </div>
                  
                  {/* Plus Jakarta Sans / Outfit Quantities with min 44px touch targets */}
                  <div className="flex items-center gap-1 bg-[#FAF8F5] p-1 rounded-xl border border-[#1C1917]/5 ml-auto">
                    <button 
                      onClick={() => updateCartQuantity(c.item.id, c.quantity - 1)} 
                      className="w-10 h-10 min-w-[40px] min-h-[40px] flex items-center justify-center bg-white rounded-lg shadow-xs font-black text-stone-700 hover:text-stone-900 transition-colors active:scale-95 cursor-pointer"
                      title="One fewer"
                      aria-label={`One fewer ${c.item.name}`}
                    >
                      <Minus size={15} />
                    </button>
                    <span className="font-mono font-bold text-sm w-7 text-center text-[#1C1917]">{c.quantity}</span>
                    <button 
                      onClick={() => updateCartQuantity(c.item.id, c.quantity + 1)} 
                      className="w-10 h-10 min-w-[40px] min-h-[40px] flex items-center justify-center bg-white rounded-lg shadow-xs font-black text-stone-700 hover:text-stone-900 transition-colors active:scale-95 cursor-pointer"
                      title="One more"
                      aria-label={`One more ${c.item.name}`}
                    >
                      <Plus size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick Discount Presets */}
      <div className="mb-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm text-[#1C1917]/80 flex items-center gap-1.5">
            <Tag size={14} className="text-[#7A5D33]" aria-hidden="true" />
            Discount
          </span>
          {customDiscount > 0 && (
            <button 
              type="button" 
              onClick={() => setCustomDiscount(0)}
              className="text-[11px] font-mono text-rose-700 hover:underline cursor-pointer"
            >
              Remove
            </button>
          )}
        </div>
        <div className="grid grid-cols-4 gap-2">
          {[5, 10, 15, 20].map((disc) => (
            <button
              key={disc}
              type="button"
              onClick={() => setCustomDiscount(customDiscount === disc ? 0 : disc)}
              aria-pressed={customDiscount === disc}
              className={`py-2 px-1 rounded-xl text-sm font-medium tabular-nums border transition-all min-h-[44px] cursor-pointer whitespace-nowrap ${
                customDiscount === disc 
                  ? "bg-[#7A5D33]/15 border-[#7A5D33] text-[#7A5D33] shadow-xs" 
                  : "bg-white border-[#1C1917]/10 text-[#1C1917]/80 hover:bg-[#FAF8F5]"
              }`}
            >
              -${disc}
            </button>
          ))}
        </div>
      </div>

      {/* Order Totals Breakdown */}
      <div className="space-y-1.5 pt-3 border-t border-[#1C1917]/10 mb-4 text-sm tabular-nums">
        <div className="flex justify-between text-[#1C1917]/70">
          <span>Subtotal</span>
          <span className="text-[#1C1917]">${cartSubtotal.toFixed(2)}</span>
        </div>
        {customDiscount > 0 && (
          <div className="flex justify-between text-[#7A5D33]">
            <span>Discount</span>
            <span>-${customDiscount.toFixed(2)}</span>
          </div>
        )}
        <div className="flex justify-between items-baseline text-[#1C1917] pt-1">
          <span className="font-serif text-lg">Total</span>
          <span className="text-2xl font-semibold">${cartTotal.toFixed(2)}</span>
        </div>
      </div>

      {/* Quick-Tap Checkout Action Button with min 48px target */}
      <button 
        onClick={() => {
          setIsCheckoutOpen(true);
          setIsMobileCartDrawerOpen(false);
        }}
        disabled={cart.length === 0}
        className="w-full py-4 px-6 rounded-2xl bg-[#1C1917] hover:bg-[#7A5D33] active:scale-[0.99] text-white font-sans font-bold text-sm sm:text-base tracking-wide shadow-md transition-all disabled:opacity-40 disabled:active:scale-100 disabled:cursor-not-allowed min-h-[48px] flex items-center justify-center gap-2 cursor-pointer"
      >
        <CreditCard size={17} aria-hidden="true" />
        <span className="whitespace-nowrap">Charge ${cartTotal.toFixed(2)}</span>
      </button>
    </div>
  );

  const content = (
    <div className={`w-full max-w-7xl mx-auto flex flex-col gap-4 font-sans pb-40 sm:pb-36 md:pb-4 text-[#1C1917] ${isModal ? 'p-3 sm:p-5 bg-[#FAF8F5]' : ''} ${isModal ? 'sm:rounded-3xl sm:my-8 sm:border sm:border-[#1C1917]/10 sm:shadow-2xl' : ''}`}>
      
      {/* Where you're selling, then the few actions needed while selling */}
      <header className="bg-white rounded-2xl p-3 sm:p-4 shadow-xs border border-[#1C1917]/10 flex flex-col gap-3" data-testid="register-header">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div role="group" aria-label="Where you're selling" className="flex w-full sm:w-auto sm:inline-flex p-1 bg-[#FAF8F5] rounded-xl border border-[#1C1917]/10">
            <button
              type="button"
              aria-pressed={registerMode === "market"}
              onClick={() => setRegisterMode("market")}
              className={`flex-1 sm:flex-none justify-center flex items-center gap-1.5 px-3.5 rounded-lg text-sm font-medium transition-colors cursor-pointer min-h-[44px] whitespace-nowrap ${
                registerMode === "market" ? "bg-[#1C1917] text-white shadow-xs" : "text-[#1C1917]/70 hover:text-[#1C1917]"
              }`}
            >
              <Store size={15} />
              At a market
            </button>
            <button
              type="button"
              aria-pressed={registerMode === "studio"}
              onClick={() => {
                setRegisterMode("studio");
                setMarketId("studio-in-person");
                setMarketName("Dallas Atelier Studio (In-Person)");
              }}
              className={`flex-1 sm:flex-none justify-center flex items-center gap-1.5 px-3.5 rounded-lg text-sm font-medium transition-colors cursor-pointer min-h-[44px] whitespace-nowrap ${
                registerMode === "studio" ? "bg-[#1C1917] text-white shadow-xs" : "text-[#1C1917]/70 hover:text-[#1C1917]"
              }`}
            >
              <Compass size={15} />
              At the studio
            </button>
          </div>

          {registerMode === "market" ? (
            <div className="flex items-center gap-2 min-w-0 w-full sm:w-auto">
              <label htmlFor="register-market" className="sr-only">Market</label>
              <MapPin size={15} className="text-[#7A5D33] shrink-0" aria-hidden="true" />
              {markets.length > 0 ? (
                <select
                  id="register-market"
                  value={marketId}
                  onChange={(e) => {
                    const selected = markets.find(m => String(m.id) === e.target.value);
                    if (selected) {
                      setMarketId(selected.id);
                      setMarketName(selected.name);
                    }
                  }}
                  className="min-w-0 flex-1 sm:flex-none sm:max-w-xs bg-white border border-[#1C1917]/15 rounded-xl px-3 min-h-[44px] text-sm font-medium text-[#1C1917] focus:outline-none focus:border-[#7A5D33] cursor-pointer truncate"
                >
                  {markets.map(m => (
                    <option key={m.id} value={m.id}>
                      {m.name} {m.location || m.venueAddress ? `(${m.location || m.venueAddress})` : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id="register-market"
                  type="text"
                  value={marketName}
                  onChange={(e) => setMarketName(e.target.value)}
                  placeholder="Market name"
                  className="min-w-0 flex-1 sm:flex-none bg-white border border-[#1C1917]/15 rounded-xl px-3 min-h-[44px] text-sm font-medium text-[#1C1917] focus:outline-none focus:border-[#7A5D33]"
                />
              )}
              <button
                type="button"
                onClick={() => setIsQuickAddMarketOpen(true)}
                className="shrink-0 inline-flex items-center gap-1 px-3 min-h-[44px] rounded-xl border border-[#1C1917]/15 text-sm text-[#1C1917] hover:bg-[#FAF8F5] cursor-pointer"
                title="Add a market"
              >
                <Plus size={14} />
                <span className="hidden sm:inline">New market</span>
                <span className="sm:hidden">New</span>
              </button>
            </div>
          ) : (
            <p className="text-sm text-[#1C1917]/70">Sales are saved as studio sales.</p>
          )}

          {isOfflineMode && (
            <span className="px-2.5 py-1 rounded-lg text-xs font-medium bg-rose-50 text-rose-800 border border-rose-200">
              Offline: sales will sync when you’re back online
            </span>
          )}
          <div className="hidden sm:flex flex-wrap items-center gap-2 sm:ml-auto">
            <button
              type="button"
              onClick={() => setShowQuickAdd(!showQuickAdd)}
              aria-expanded={showQuickAdd}
              className={`hidden md:inline-flex px-3.5 rounded-xl border text-sm font-medium items-center gap-1.5 transition-colors min-h-[44px] cursor-pointer ${
                showQuickAdd
                  ? "bg-[#7A5D33]/10 border-[#7A5D33] text-[#7A5D33]"
                  : "bg-white border-[#1C1917]/15 text-[#1C1917] hover:bg-[#FAF8F5]"
              }`}
            >
              <Plus size={15} />
              Custom piece
            </button>
            <button
              type="button"
              onClick={() => {
                const rep = runDeepLinkDiagnostics(
                  Math.round(cartTotal * 100) || 10500,
                  squareClientId,
                  posCallbackUrl
                );
                setDiagnosticsReport(rep);
                setShowDiagnosticsModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-xl text-sm text-[#1C1917]/70 hover:text-[#1C1917] hover:bg-[#FAF8F5] cursor-pointer"
              title="Check the card reader and Square app connection"
            >
              <Activity size={15} />
              <span className="hidden sm:inline">Card reader help</span>
            </button>
          </div>
        </div>

        {/* Phone: switch between the bags and the cart */}
        <div className="flex md:hidden bg-[#FAF8F5] p-1 rounded-xl border border-[#1C1917]/10" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === "catalog"}
            onClick={() => setMobileTab("catalog")}
            className={`flex-1 flex items-center justify-center gap-1.5 rounded-lg text-sm font-medium min-h-[40px] ${
              mobileTab === "catalog" ? "bg-white text-[#1C1917] shadow-xs" : "text-[#1C1917]/60"
            }`}
          >
            <Layers size={15} />
            Bags
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === "cart"}
            onClick={() => setMobileTab("cart")}
            className={`flex-1 flex items-center justify-center gap-1.5 rounded-lg text-sm font-medium min-h-[40px] ${
              mobileTab === "cart" ? "bg-white text-[#1C1917] shadow-xs" : "text-[#1C1917]/60"
            }`}
          >
            <ShoppingCart size={15} />
            Cart ({totalItems})
          </button>
        </div>
      </header>

      {/* Quick Add Custom Item Collapsible Panel */}
      {showQuickAdd && (
        <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-xs border border-[#1C1917]/10 animate-fadeIn">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-mono uppercase tracking-wider text-[#1C1917] font-bold flex items-center gap-2">
              <Sparkles size={14} className="text-[#7A5D33]" />
              Quick Custom Studio Item (Uninventoried Commission / Strap)
            </h3>
            <button 
              type="button" 
              onClick={() => setShowQuickAdd(false)}
              className="text-[#1C1917]/40 hover:text-[#1C1917] p-1.5 cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
          <form className="flex flex-col sm:flex-row gap-2.5" onSubmit={(e) => {
            e.preventDefault();
            const form = e.target as HTMLFormElement;
            const nameInput = form.elements.namedItem("itemName") as HTMLInputElement;
            const priceInput = form.elements.namedItem("itemPrice") as HTMLInputElement;
            if (nameInput.value && priceInput.value) {
              const parsedVal = Number(priceInput.value) || 0;
              addToCart({
                id: `custom_${Date.now()}`,
                name: nameInput.value,
                price: parsedVal,
                retailPrice: parsedVal,
                stock: 1,
                Current_Stock: 1,
                isCustom: true
              });
              nameInput.value = "";
              priceInput.value = "";
              setShowQuickAdd(false);
            }
          }}>
            <input 
              type="text" 
              name="itemName" 
              placeholder="Item Description (e.g. Bespoke Leopard Strap)" 
              required 
              className="flex-1 bg-[#FAF8F5] border border-[#1C1917]/15 rounded-xl px-4 py-3 text-sm font-bold text-[#1C1917] outline-none focus:border-[#7A5D33] placeholder:font-normal min-h-[48px]" 
            />
            <div className="relative sm:w-36">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#1C1917]/40 text-sm font-bold font-mono">$</span>
              <input 
                type="number" 
                name="itemPrice" 
                min="0" 
                step="any" 
                placeholder="0.00" 
                required 
                className="w-full bg-[#FAF8F5] border border-[#1C1917]/15 rounded-xl pl-8 pr-3 py-3 text-sm font-mono font-bold text-[#1C1917] outline-none focus:border-[#7A5D33] placeholder:font-normal min-h-[48px]" 
              />
            </div>
            <button 
              type="submit" 
              className="bg-[#1C1917] hover:bg-[#7A5D33] text-white font-bold px-6 py-3 rounded-xl transition-colors min-h-[48px] flex items-center justify-center gap-1.5 shrink-0 cursor-pointer text-xs uppercase tracking-wider"
            >
              <Plus size={16} />
              Add to Register
            </button>
          </form>
        </div>
      )}

      {/* DUAL-LAYOUT POS ARCHITECTURE */}
      <div className="grid grid-cols-1 md:grid-cols-12 lg:grid-cols-12 gap-6 items-start">
        
        {/* 1. PRODUCT CATALOG SECTION */}
        {/* Tablet: 8 Cols (lg:col-span-8) with 3-column large tactile cards. Mobile: 1 Col stack. */}
        <div className={`md:col-span-7 lg:col-span-8 flex flex-col gap-4 ${mobileTab === "cart" ? "hidden md:flex" : "flex"}`}>
          <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-xs border border-[#1C1917]/10 flex flex-col">
            
            {/* Search & Stock Filter Header */}
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between mb-4">
              <div className="relative flex-1">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#1C1917]/40" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search bags"
                  aria-label="Search bags"
                  className="w-full bg-[#FAF8F5] border border-[#1C1917]/15 rounded-xl pl-10 pr-8 py-2.5 text-sm font-medium text-[#1C1917] outline-none focus:border-[#7A5D33] placeholder:text-[#1C1917]/40 min-h-[48px]"
                />
                {searchQuery && (
                  <button 
                    type="button" 
                    onClick={() => setSearchQuery("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#1C1917]/40 hover:text-[#1C1917] p-1 cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
              <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                <label className="flex items-center gap-2 cursor-pointer text-xs font-mono text-[#1C1917]/70 min-h-[44px] select-none">
                  <input 
                    type="checkbox" 
                    checked={showOutOfStock}
                    onChange={(e) => setShowOutOfStock(e.target.checked)}
                    className="w-4 h-4 rounded border-[#1C1917]/30 text-[#7A5D33] focus:ring-[#7A5D33]"
                  />
                  <span>Show sold out</span>
                </label>
                <span className="text-sm text-[#1C1917]/60 tabular-nums whitespace-nowrap">
                  {filteredInventory.length} {filteredInventory.length === 1 ? 'bag' : 'bags'}
                </span>
              </div>
            </div>

            {/* Inventory Display: 
                - Tablet/iPad View (>= 768px): 3-Column Large Tactile Touch Cards 
                - Mobile iPhone View (< 768px): Single-Column Streamlined Vertical Card Stack
            */}
            {filteredInventory.length === 0 ? (
              <div className="py-16 px-4 text-center text-[#1C1917]/40 space-y-2">
                <Package size={40} className="mx-auto opacity-30 stroke-1" />
                <p className="text-base font-bold font-serif text-[#1C1917]/70">
                  {searchQuery ? `No bags match “${searchQuery}”` : `No ready-made bags in stock. Add them under Ready-made bags, or ring up a custom piece.`}
                </p>
                {searchQuery && (
                  <button 
                    type="button" 
                    onClick={() => setSearchQuery("")}
                    className="text-xs text-[#7A5D33] font-bold font-mono underline cursor-pointer"
                  >
                    Clear search
                  </button>
                )}
              </div>
            ) : isTabletView ? (
              /* IPAD / TABLET 3-COLUMN TACTILE GRID (Touch-screen optimized) */
              <div className="grid grid-cols-2 2xl:grid-cols-3 gap-4 overflow-y-auto max-h-[72vh] pr-1">
                {filteredInventory.map(item => {
                  const currentStock = item.stock ?? item.Current_Stock ?? 0;
                  const isInStock = currentStock > 0;
                  const itemPrice = item.retailPrice ?? item.price ?? 0;
                  const itemInCart = cart.find(c => c.item.id === item.id);

                  return (
                    <div 
                      key={item.id} 
                      className={`group flex flex-col justify-between bg-white rounded-2xl border transition-all duration-200 p-4 relative ${
                        itemInCart 
                          ? "border-[#7A5D33] ring-1 ring-[#7A5D33] shadow-sm bg-[#7A5D33]/5" 
                          : "border-[#1C1917]/10 hover:border-[#7A5D33]/50 hover:shadow-md bg-white"
                      } ${!isInStock ? "opacity-60 bg-[#FAF8F5]" : ""}`}
                    >
                      <div>
                        {/* Tactile Image / Placeholder */}
                        <div 
                          className="aspect-[4/3] rounded-xl overflow-hidden bg-[#FAF8F5] border border-[#1C1917]/5 mb-3 relative cursor-pointer"
                          onClick={() => isInStock && addToCart(item)}
                        >
                          {item.imageUrl ? (
                            <img 
                              src={item.imageUrl} 
                              alt={item.name} 
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" 
                            />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center text-[#1C1917]/30">
                              <Package size={28} className="mb-1 stroke-1" />
                            </div>
                          )}

                          {/* Stock Badge Overlay */}
                          <div className="absolute top-2 left-2 flex gap-1">
                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                              isInStock ? "bg-white/95 text-[#1C1917] border border-[#1C1917]/10" : "bg-[#1C1917] text-white"
                            }`}>
                              {isInStock ? `${currentStock} in stock` : "Sold out"}
                            </span>
                          </div>

                          {itemInCart && (
                            <div className="absolute bottom-2 right-2 bg-[#7A5D33] text-white px-2 py-0.5 rounded-full text-xs font-medium">
                              In cart: {itemInCart.quantity}
                            </div>
                          )}
                        </div>

                        {/* Title and Pricing */}
                        <h4 className="font-serif text-lg text-[#1C1917] line-clamp-2 leading-snug break-words" title={item.name}>
                          {item.name}
                        </h4>
                        <div className="flex items-center justify-between mt-1 mb-3">
                          <span className="font-semibold tabular-nums text-lg text-[#1C1917]">
                            ${itemPrice.toFixed(2)}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingItem(item);
                            }}
                            className="w-11 h-11 flex items-center justify-center text-[#1C1917]/50 hover:text-[#1C1917] rounded-lg hover:bg-stone-100 transition-colors"
                            title="Change stock or price"
                            aria-label={`Change stock or price of ${item.name}`}
                          >
                            <Edit2 size={14} />
                          </button>
                        </div>
                      </div>

                      {/* Large Tactile Add to Register Button (min 48px height) */}
                      <button
                        type="button"
                        onClick={() => addToCart(item)}
                        disabled={!isInStock}
                        className="w-full py-3 px-3 rounded-xl bg-[#1C1917] hover:bg-[#7A5D33] active:scale-[0.98] text-white font-medium text-sm transition-all disabled:opacity-40 disabled:active:scale-100 disabled:cursor-not-allowed min-h-[48px] flex items-center justify-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap"
                      >
                        <Plus size={16} />
                        <span>{isInStock ? (itemInCart ? 'Add another' : 'Add to cart') : 'Sold out'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* IPHONE / MOBILE SINGLE-COLUMN VERTICAL STACK */
              <div className="space-y-3 overflow-y-auto max-h-[66vh] pr-1">
                {filteredInventory.map(item => {
                  const currentStock = item.stock ?? item.Current_Stock ?? 0;
                  const isInStock = currentStock > 0;
                  const itemPrice = item.retailPrice ?? item.price ?? 0;
                  const itemInCart = cart.find(c => c.item.id === item.id);

                  return (
                    <div 
                      key={item.id} 
                      className={`flex items-center justify-between p-3 rounded-2xl border transition-all ${
                        itemInCart 
                          ? "bg-[#7A5D33]/5 border-[#7A5D33]" 
                          : "bg-white border-[#1C1917]/10"
                      } ${!isInStock ? "opacity-60 bg-[#FAF8F5]" : ""}`}
                    >
                      <div 
                        className="flex-1 min-w-0 pr-2 cursor-pointer flex items-center gap-3" 
                        onClick={() => isInStock && addToCart(item)}
                      >
                        {item.imageUrl ? (
                          <img 
                            src={item.imageUrl} 
                            alt={item.name} 
                            className="w-16 h-16 object-cover rounded-xl bg-stone-100 shrink-0 border border-[#1C1917]/10" 
                          />
                        ) : (
                          <div className="w-16 h-16 rounded-xl bg-[#FAF8F5] flex items-center justify-center shrink-0 border border-[#1C1917]/10">
                            <Package size={22} className="text-[#1C1917]/40" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="font-serif text-[#1C1917] text-[17px] leading-snug line-clamp-2">
                            {item.name}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#1C1917]/60 mt-1 tabular-nums">
                            <span className="font-semibold text-[#1C1917] text-sm">
                              ${itemPrice.toFixed(2)}
                            </span>
                            <span className={isInStock ? "text-[#1C1917]/60" : "text-rose-700 font-medium"}>
                              {isInStock ? `${currentStock} in stock` : 'Sold out'}
                            </span>
                            {itemInCart && (
                              <span className="bg-[#7A5D33] text-white px-1.5 py-0.5 rounded-full text-[11px] font-medium">
                                In cart: {itemInCart.quantity}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <button 
                          onClick={() => addToCart(item)}
                          disabled={!isInStock}
                          aria-label={`Add ${item.name} to cart`}
                          className="px-4 py-3 min-h-[48px] rounded-xl bg-[#1C1917] hover:bg-[#7A5D33] active:scale-95 text-white font-medium text-sm shadow-xs transition-all disabled:opacity-40 disabled:active:scale-100 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
                        >
                          <Plus size={15} />
                          <span>Add</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingItem(item)}
                          className="min-h-[36px] px-2 inline-flex items-center gap-1 text-xs text-[#1C1917]/60 hover:text-[#1C1917] cursor-pointer"
                          aria-label={`Change stock or price of ${item.name}`}
                        >
                          <Edit2 size={12} />
                          Edit
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* 2. TABLET PERSISTENT STICKY CART DRAWER (>= 768px, Occupies lg:col-span-4) */}
        <div className="hidden md:flex md:col-span-5 lg:col-span-4 sticky top-6 self-start flex-col gap-4">
          {renderCartPanel(false)}

          {/* Pending Offline Sync Card */}
          {offlineQueue.length > 0 && (
            <div className="bg-white rounded-2xl p-4 shadow-xs border border-[#1C1917]/10 border-l-4 border-l-amber-500 font-mono text-xs">
              <div className="flex items-center gap-2 mb-2">
                <History size={16} className="text-amber-600" />
                <h3 className="font-medium text-[#1C1917]">Waiting to sync</h3>
              </div>
              <p className="text-[#1C1917]/60">
                {offlineQueue.length} {offlineQueue.length === 1 ? 'sale was' : 'sales were'} saved while offline. They’ll be added to your records once you’re back online.
              </p>
            </div>
          )}
        </div>

        {/* Mobile Full Cart Tab View (< 768px when user switches tab to cart) */}
        <div className={`md:hidden col-span-1 flex-col gap-4 ${mobileTab === "cart" ? "flex" : "hidden"}`}>
          {renderCartPanel(false)}
        </div>
      </div>

      {/* 3. PERSISTENT STICKY MOBILE ADMIN/POS ACTION BAR (< 768px) */}
      <nav 
        aria-label="Mobile Point of Sale Action Bar"
        className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#1C1917]/15 shadow-[0_-8px_25px_rgba(0,0,0,0.08)] px-3 pt-2.5 pb-[calc(env(safe-area-inset-bottom)+0.6rem)] md:hidden"
      >
        {/* Row 1: Cart Status & Quick Checkout Trigger */}
        <div className="flex items-center justify-between gap-3 max-w-lg mx-auto">
          <button 
            type="button"
            className="flex items-center gap-2.5 py-1 px-2.5 rounded-xl hover:bg-stone-100 active:bg-stone-200 transition-colors text-left cursor-pointer min-h-[44px]"
            onClick={() => setIsMobileCartDrawerOpen(true)}
            aria-label="Open Register Cart Drawer"
          >
            <div className="relative">
              <div className="w-10 h-10 rounded-xl bg-[#FAF8F5] border border-[#1C1917]/10 flex items-center justify-center text-[#1C1917]">
                <ShoppingCart size={18} />
              </div>
              {totalItems > 0 && (
                <span className="absolute -top-1 -right-1 bg-[#7A5D33] text-white text-[10px] font-mono font-bold w-4 h-4 rounded-full flex items-center justify-center shadow-xs">
                  {totalItems}
                </span>
              )}
            </div>
            <div>
              <div className="text-xs text-[#1C1917]/60 whitespace-nowrap">
                {totalItems > 0 ? `${totalItems} item${totalItems === 1 ? '' : 's'}` : "Cart is empty"}
              </div>
              <div className="text-lg font-mono font-black text-[#1C1917] leading-tight">
                ${cartTotal.toFixed(2)}
              </div>
            </div>
          </button>
          
          <div className="flex items-center gap-2">
            {cart.length > 0 ? (
              <>
                <button
                  type="button"
                  onClick={() => setIsCheckoutOpen(true)}
                  className="px-4 py-2.5 rounded-xl bg-[#1C1917] hover:bg-[#7A5D33] active:scale-95 text-white font-medium text-sm min-h-[46px] shadow-sm flex items-center gap-2 cursor-pointer transition-all whitespace-nowrap"
                >
                  <CreditCard size={15} aria-hidden="true" />
                  <span>Charge ${cartTotal.toFixed(2)}</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setShowQuickAdd(true)}
                className="px-4 py-2.5 rounded-xl bg-[#7A5D33] hover:bg-[#1C1917] active:scale-95 text-white font-medium text-sm min-h-[46px] shadow-sm flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap"
              >
                <Plus size={15} />
                <span>Custom piece</span>
              </button>
            )}
          </div>
        </div>

        {/* Row 2: Management Tasks Bar (One-Tap Access without Scrolling to Top of Long Lists) */}
        <div className="flex items-center justify-around gap-1 max-w-lg mx-auto mt-2 pt-2 border-t border-[#1C1917]/10 text-[#1C1917]/75 text-xs [&_svg]:shrink-0">
          {/* 2. Instant Search Shortcut (Focuses and scrolls to search) */}
          <button
            type="button"
            onClick={() => {
              setMobileTab("catalog");
              setTimeout(() => {
                if (searchInputRef.current) {
                  searchInputRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
                  searchInputRef.current.focus();
                }
              }, 50);
            }}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-stone-100 active:bg-stone-200 transition-colors cursor-pointer min-h-[40px]"
            title="Search Catalog"
          >
            <Search size={14} />
            <span>Search</span>
          </button>

          {/* 3. Sync Live Inventory from Firestore */}
          <button
            type="button"
            onClick={() => {
              fetchInventory();
              showToast("🔄 Syncing live studio inventory...");
            }}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-stone-100 active:bg-stone-200 transition-colors cursor-pointer min-h-[40px]"
            title="Sync Live Stock"
          >
            <RefreshCw size={14} />
            <span>Sync</span>
          </button>

          {/* 4. Quick Custom Piece Adder */}
          <button
            type="button"
            onClick={() => setShowQuickAdd(prev => !prev)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-stone-100 active:bg-stone-200 transition-colors cursor-pointer min-h-[40px]"
            title="Custom Piece"
          >
            <Plus size={14} />
            <span>Custom</span>
          </button>

          {/* 5. Clear Cart (When cart has items) */}
          {cart.length > 0 && (
            <button
              type="button"
              onClick={() => {
                if (window.confirm("Clear all items from register cart?")) {
                  setCart([]);
                  showToast("🗑️ Register cart cleared.");
                }
              }}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-rose-50 text-stone-500 hover:text-rose-600 transition-colors cursor-pointer min-h-[40px]"
              title="Clear Cart"
            >
              <Trash2 size={14} />
              <span>Clear</span>
            </button>
          )}

          {/* 6. Exit POS to Studio Workspace */}
          {onExit && (
            <button
              type="button"
              onClick={onExit}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-stone-100 text-stone-500 hover:text-stone-900 transition-colors cursor-pointer min-h-[40px]"
              title="Return to Studio Workspace"
            >
              <ArrowLeft size={14} />
              <span>Exit</span>
            </button>
          )}
        </div>
      </nav>

      {/* Mobile Market Switcher Bottom Sheet Drawer */}
      {isMarketDrawerOpen && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[9999998] flex items-end justify-center bg-stone-950/60 backdrop-blur-sm md:hidden animate-fadeIn"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsMarketDrawerOpen(false);
          }}
        >
          <div className="bg-white w-full max-h-[80vh] rounded-t-3xl shadow-2xl border-t border-[#1C1917]/10 flex flex-col overflow-hidden animate-slideUp">
            <div className="p-4 border-b border-[#1C1917]/10 flex items-center justify-between bg-[#FAF8F5]">
              <div className="flex items-center gap-2">
                <Store size={18} className="text-[#7A5D33]" />
                <h3 className="font-serif font-bold text-base text-[#1C1917]">Select Pop-Up Market Event</h3>
              </div>
              <button 
                type="button" 
                onClick={() => setIsMarketDrawerOpen(false)}
                className="w-9 h-9 flex items-center justify-center rounded-xl bg-white text-stone-500 hover:text-stone-900 border border-[#1C1917]/10 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-2">
              <p className="text-xs text-[#1C1917]/60 font-mono mb-3">
                Switching active market tags sales and inventory decrements to the chosen venue without having to scroll.
              </p>

              {markets.map(m => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setMarketId(m.id);
                    setMarketName(m.name);
                    setIsMarketDrawerOpen(false);
                    showToast(`📍 Active Market switched to: ${m.name}`);
                  }}
                  className={`w-full p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all min-h-[48px] cursor-pointer ${
                    marketId === m.id
                      ? "border-[#7A5D33] bg-[#7A5D33]/10 text-[#7A5D33] font-bold"
                      : "border-[#1C1917]/10 bg-white hover:bg-[#FAF8F5] text-[#1C1917]"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Store size={16} className={marketId === m.id ? "text-[#7A5D33]" : "text-stone-400"} />
                    <div>
                      <div className="text-sm font-sans font-bold">{m.name}</div>
                      {m.dates && <div className="text-[11px] font-mono text-stone-500">{m.dates}</div>}
                    </div>
                  </div>
                  {marketId === m.id && <CheckCircle2 size={18} className="text-[#7A5D33]" />}
                </button>
              ))}

              <div className="pt-3 border-t border-[#1C1917]/10 mt-3 space-y-2">
                <label className="block text-xs font-mono font-bold text-[#1C1917]/70">
                  Or enter Custom Pop-Up Event Name:
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    defaultValue={marketName}
                    placeholder="e.g. Bishop Arts Market"
                    id="mobile-custom-market-input"
                    className="flex-1 bg-[#FAF8F5] border border-[#1C1917]/15 rounded-xl px-3.5 py-2 text-sm font-sans font-medium outline-none focus:border-[#7A5D33] min-h-[44px]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const inp = document.getElementById("mobile-custom-market-input") as HTMLInputElement;
                      if (inp && inp.value.trim()) {
                        setMarketName(inp.value.trim());
                        setMarketId(`custom-${Date.now()}`);
                        setIsMarketDrawerOpen(false);
                        showToast(`📍 Market set to: ${inp.value.trim()}`);
                      }
                    }}
                    className="px-4 py-2 bg-[#1C1917] hover:bg-[#7A5D33] text-white font-bold text-xs rounded-xl min-h-[44px] cursor-pointer"
                  >
                    Set
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Mobile Bottom Sheet Cart Drawer */}
      {isMobileCartDrawerOpen && typeof document !== "undefined" && createPortal(
        <div 
          className="fixed inset-0 z-[9999998] flex items-end justify-center bg-stone-950/60 backdrop-blur-sm md:hidden animate-fadeIn"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsMobileCartDrawerOpen(false);
          }}
        >
          <div className="bg-white w-full max-h-[85vh] rounded-t-3xl shadow-2xl border-t border-[#1C1917]/10 flex flex-col overflow-hidden animate-slideUp">
            <div className="p-4 border-b border-[#1C1917]/10 flex items-center justify-between">
              <span className="font-serif font-bold text-base text-[#1C1917]">Register Cart</span>
              <button 
                type="button" 
                onClick={() => setIsMobileCartDrawerOpen(false)}
                className="w-10 h-10 flex items-center justify-center rounded-xl bg-[#FAF8F5] text-stone-500 hover:text-stone-900 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-4 overflow-y-auto flex-1">
              {renderCartPanel(true)}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Review & Pay Checkout Modal */}
      {isCheckoutOpen && typeof document !== "undefined" && createPortal(
        <div 
          className="fixed inset-0 z-[9999999] flex items-center justify-center p-3 sm:p-4 md:p-6 bg-stone-950/75 backdrop-blur-sm overflow-y-auto"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsCheckoutOpen(false);
          }}
        >
          <form 
            onSubmit={handleRingUp}
            className="bg-white text-[#1C1917] w-full sm:max-w-md max-h-[88vh] flex flex-col rounded-3xl shadow-2xl border border-[#1C1917]/10 animate-fadeIn my-auto overflow-hidden"
          >
            <div className="flex items-center justify-between p-5 border-b border-[#1C1917]/10 bg-white sticky top-0 z-10">
              <div>
                <h3 className="font-serif text-2xl text-[#1C1917]">Take payment</h3>
                <p className="text-sm text-[#1C1917]/60">{registerMode === "market" ? marketName : "At the studio"}</p>
              </div>
              <button
                type="button"
                onClick={() => setIsCheckoutOpen(false)}
                className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl bg-[#FAF8F5] hover:bg-stone-200 text-stone-600 font-black text-sm flex items-center justify-center transition-colors cursor-pointer border border-[#1C1917]/5"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 flex-1 overscroll-contain">
              {/* Cart Items List */}
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1 bg-[#FAF8F5] p-3 rounded-2xl border border-[#1C1917]/10">
                {cart.map(c => {
                  const price = c.item.retailPrice ?? c.item.price ?? 0;
                  return (
                    <div key={c.item.id} className="flex justify-between items-center bg-white p-2.5 rounded-xl border border-[#1C1917]/5">
                      <div className="flex-1 pr-2 truncate">
                        <div className="font-bold text-[#1C1917] truncate text-xs sm:text-sm">{c.item.name}</div>
                        <div className="text-[11px] font-mono text-[#1C1917]/60">${price.toFixed(2)} each</div>
                      </div>
                      <div className="flex items-center gap-1.5 bg-[#FAF8F5] p-1 rounded-lg shrink-0">
                        <button 
                          type="button" 
                          onClick={() => updateCartQuantity(c.item.id, c.quantity - 1)} 
                          className="w-8 h-8 rounded bg-white flex items-center justify-center font-bold text-stone-700 shadow-xs cursor-pointer"
                        >
                          −
                        </button>
                        <span className="font-mono font-bold w-5 text-center text-xs">{c.quantity}</span>
                        <button 
                          type="button" 
                          onClick={() => updateCartQuantity(c.item.id, c.quantity + 1)} 
                          className="w-8 h-8 rounded bg-white flex items-center justify-center font-bold text-stone-700 shadow-xs cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Subtotal and Discount Controls */}
              <div className="space-y-2 pt-1 font-mono text-xs">
                <div className="flex justify-between text-[#1C1917]/70 font-bold">
                  <span>Subtotal</span>
                  <span>${cartSubtotal.toFixed(2)}</span>
                </div>
                
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-sm text-[#1C1917]">Discount ($)</label>
                    {customDiscount > 0 && (
                      <span className="text-xs text-[#7A5D33] font-bold">-${customDiscount} applied</span>
                    )}
                  </div>
                  <input 
                    type="number" 
                    step="any" 
                    min="0" 
                    max={cartSubtotal}
                    value={customDiscount}
                    onChange={e => setCustomDiscount(Number(e.target.value) || 0)}
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#1C1917]/15 rounded-xl text-sm font-bold min-h-[44px]"
                  />
                </div>
              </div>

              {/* Patron Identification (Optional) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-sm text-[#1C1917]/80 mb-1">Customer name <span className="text-[#1C1917]/50">(optional)</span></label>
                  <input 
                    type="text"
                    value={customerName}
                    onChange={e => setCustomerName(e.target.value)}
                    placeholder="Name"
                    className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#1C1917]/15 rounded-xl text-xs font-medium min-h-[44px]"
                  />
                </div>
                <div>
                  <label className="block text-sm text-[#1C1917]/80 mb-1">Email for a receipt <span className="text-[#1C1917]/50">(optional)</span></label>
                  <input 
                    type="email"
                    value={customerEmail}
                    onChange={e => setCustomerEmail(e.target.value)}
                    placeholder="name@email.com"
                    className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#1C1917]/15 rounded-xl text-xs font-medium min-h-[44px]"
                  />
                </div>
              </div>
              
              {/* Optional Commission Deposit Toggle */}
              <label className="flex items-start gap-2.5 cursor-pointer p-3 rounded-2xl bg-[#7A5D33]/5 border border-[#7A5D33]/20">
                <input 
                  type="checkbox" 
                  checked={isDeposit} 
                  onChange={e => setIsDeposit(e.target.checked)} 
                  className="mt-1 w-4 h-4 rounded text-[#7A5D33] focus:ring-[#7A5D33] cursor-pointer" 
                />
                <div>
                  <span className="text-sm font-medium text-[#1C1917] block">Deposit on a custom order</span>
                  <span className="text-[11px] text-[#1C1917]/60 leading-tight block">
                    Take a deposit now; the rest is due when the bag is ready.
                  </span>
                </div>
              </label>

              {/* Tender Type Selection (Cash Free Atelier) */}
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between">
                  <span className="block text-sm text-[#1C1917]/80">How they’re paying</span>
                  <span className="text-xs text-[#1C1917]/50">Card or phone only, no cash</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTenderMethod("app_switch");
                      setPaymentError(null);
                    }}
                    className={`p-3 rounded-2xl border text-xs font-bold flex flex-col items-center justify-center gap-1.5 transition-all min-h-[56px] cursor-pointer ${
                      tenderMethod === "app_switch"
                        ? "border-[#7A5D33] bg-[#7A5D33]/10 text-[#7A5D33] ring-1 ring-[#7A5D33]"
                        : "border-[#1C1917]/10 bg-white text-[#1C1917]/70 hover:bg-[#FAF8F5]"
                    }`}
                  >
                    <ArtisanBagIcon size={20} className={tenderMethod === "app_switch" ? "text-[#7A5D33]" : "text-stone-600"} />
                    <span className="leading-tight text-center text-sm font-medium">Tap to pay</span>
                    <span className="text-[11px] text-[#1C1917]/55 font-normal">Square app</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setTenderMethod("square_link");
                      setPaymentError(null);
                    }}
                    className={`p-3 rounded-2xl border text-xs font-bold flex flex-col items-center justify-center gap-1.5 transition-all min-h-[56px] cursor-pointer ${
                      tenderMethod === "square_link"
                        ? "border-[#7A5D33] bg-[#7A5D33]/10 text-[#7A5D33] ring-1 ring-[#7A5D33]"
                        : "border-[#1C1917]/10 bg-white text-[#1C1917]/70 hover:bg-[#FAF8F5]"
                    }`}
                  >
                    <ExternalLink size={20} className={tenderMethod === "square_link" ? "text-[#7A5D33]" : "text-stone-600"} />
                    <span className="leading-tight text-center text-sm font-medium">Pay link</span>
                    <span className="text-[11px] text-[#1C1917]/55 font-normal">Apple / Google Pay</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setTenderMethod("card");
                      setPaymentError(null);
                    }}
                    className={`p-3 rounded-2xl border text-xs font-bold flex flex-col items-center justify-center gap-1.5 transition-all min-h-[56px] cursor-pointer ${
                      tenderMethod === "card"
                        ? "border-[#7A5D33] bg-[#7A5D33]/10 text-[#7A5D33] ring-1 ring-[#7A5D33]"
                        : "border-[#1C1917]/10 bg-white text-[#1C1917]/70 hover:bg-[#FAF8F5]"
                    }`}
                  >
                    <CreditCard size={20} className={tenderMethod === "card" ? "text-[#7A5D33]" : "text-stone-600"} />
                    <span className="leading-tight text-center text-sm font-medium">Type card</span>
                    <span className="text-[11px] text-[#1C1917]/55 font-normal">Card number</span>
                  </button>
                </div>
              </div>

              {/* Square POS Native App Switch Indicator (Tap to Pay on Phone) */}
              {tenderMethod === "app_switch" && (
                <div className="p-3.5 bg-teal-50/70 border border-[#7A5D33]/20 rounded-2xl space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#7A5D33]">
                    <ArtisanBagIcon size={15} className="text-[#7A5D33]" />
                    <span>Tap to pay in the Square app</span>
                  </div>
                  <p className="text-[11px] font-mono text-[#1C1917]/70 leading-relaxed">
                    The button below opens the Square app on this phone or iPad. The customer taps their card or phone; when it’s approved, you come back here and the bags are marked sold.
                  </p>
                </div>
              )}

              {/* Square Web Checkout Link Explanation (Universal Mobile Phone & PC) */}
              {tenderMethod === "square_link" && (
                <div className="p-3.5 bg-[#FAF8F5] border border-[#1C1917]/10 rounded-2xl space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#1C1917]">
                    <ExternalLink size={15} className="text-[#7A5D33]" />
                    <span>Square pay link</span>
                  </div>
                  <p className="text-[11px] font-mono text-[#1C1917]/70 leading-relaxed">
                    Opens a Square payment page that takes Apple Pay, Google Pay and cards. When it’s paid, the bags are marked sold.
                  </p>
                </div>
              )}

              {/* Inline Square Card Field (When in-browser card tender is active) */}
              {tenderMethod === "card" && (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between">
                    <label className="block text-sm text-[#1C1917]/80">Card details</label>
                    <span className="text-[10px] font-mono text-[#7A5D33] bg-[#7A5D33]/10 px-2 py-0.5 rounded font-bold">
                      256-Bit SSL
                    </span>
                  </div>
                  <div className="p-3 bg-white border border-[#1C1917]/15 rounded-2xl shadow-xs min-h-[95px] focus-within:border-[#7A5D33] focus-within:ring-1 focus-within:ring-[#7A5D33]">
                    <div id="pos-card-container" className="min-h-[85px]"></div>
                    {isPosSquareInitializing && (
                      <div className="text-center py-3 text-xs text-[#1C1917]/50 animate-pulse font-mono">
                        Loading the card form…
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Total Due Callout */}
              <div className="p-4 bg-[#FAF8F5] rounded-2xl flex items-center justify-between font-mono border border-[#1C1917]/10">
                <span className="font-serif text-lg text-[#1C1917]">Total</span>
                <span className="text-2xl font-semibold text-[#1C1917] tabular-nums">
                  ${cartTotal.toFixed(2)}
                </span>
              </div>

              {/* Persistent Manual Square POS Launch & Mobile Diagnostics Fallback */}
              <details className="group rounded-2xl border border-[#1C1917]/15 bg-white" data-testid="square-help">
                <summary className="cursor-pointer list-none px-4 min-h-[48px] flex items-center justify-between text-sm text-[#1C1917]/80">
                  <span>Square app didn’t open?</span>
                  <span className="text-xs text-[#7A5D33] group-open:hidden">Show options</span>
                  <span className="text-xs text-[#7A5D33] hidden group-open:inline">Hide</span>
                </summary>
                <div className="px-4 pb-4 pt-1 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Smartphone size={16} className="text-[#7A5D33]" />
                    <span className="text-sm text-[#1C1917]">Open the Square app directly</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const rep = runDeepLinkDiagnostics(
                        Math.round(cartTotal * 100),
                        squareClientId,
                        posCallbackUrl
                      );
                      setDiagnosticsReport(rep);
                      setShowDiagnosticsModal(true);
                    }}
                    className="text-[10px] font-mono text-[#7A5D33] hover:text-[#1C1917] flex items-center gap-1 cursor-pointer bg-[#7A5D33]/10 hover:bg-[#7A5D33]/20 px-2.5 py-1 rounded-lg transition-colors font-bold"
                  >
                    <Activity size={12} />
                    <span>POS Diagnostics</span>
                  </button>
                </div>

                {/* If running in an iframe (e.g. AI Studio mobile preview), inform user to escape to native Safari */}
                {isInsideIframe && (
                  <div className="p-3 bg-amber-50 border border-amber-200/90 rounded-xl space-y-1.5 text-amber-950">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold">
                      <AlertTriangle size={14} className="text-amber-700 shrink-0" />
                      <span>Inside Preview Iframe (iOS App Switching Blocked)</span>
                    </div>
                    <p className="text-[10px] font-mono leading-relaxed text-amber-900/80">
                      Apple WebKit strictly disables external app schemes (<code className="bg-amber-100 px-1 py-0.5 rounded">square-commerce-v1://</code>) within iframes. Tap below to launch Hook &amp; Chain directly in Mobile Safari:
                    </p>
                    <a
                      href={window.location.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 w-full py-2 bg-amber-900 hover:bg-black text-white text-[11px] font-sans font-bold rounded-lg transition-colors cursor-pointer"
                    >
                      <Compass size={14} />
                      <span>Open in Native Mobile Safari (Compass 🧭)</span>
                    </a>
                  </div>
                )}

                {/* Square Web Callback URL Alignment & Validator */}
                <div className="p-3 bg-stone-50 border border-stone-200 rounded-xl space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                      <span className="text-[11px] font-mono font-bold text-stone-800">
                        Square Callback URL:
                      </span>
                      {customCallbackOverride && (
                        <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-300">
                          Custom Override
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(posCallbackUrl);
                          showToast("📋 Copied Square Callback URL to clipboard!");
                        }}
                        className="px-2 py-1 text-[10px] font-mono font-bold bg-white hover:bg-stone-100 border border-stone-200 rounded-lg text-stone-700 flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                        title="Copy exact callback URL"
                      >
                        <Copy size={11} />
                        <span>Copy</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowCallbackSettings(prev => !prev)}
                        className={`px-2 py-1 text-[10px] font-mono font-bold border rounded-lg flex items-center gap-1 cursor-pointer transition-colors ${
                          showCallbackSettings
                            ? 'bg-[#7A5D33] text-white border-[#7A5D33]'
                            : 'bg-white hover:bg-stone-100 text-stone-700 border-stone-200'
                        }`}
                      >
                        <Settings size={11} />
                        <span>{showCallbackSettings ? 'Close' : 'Adjust'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="p-1.5 bg-white rounded-lg border border-stone-200 text-[10px] font-mono text-stone-700 break-all select-all">
                    {posCallbackUrl}
                  </div>

                  {showCallbackSettings && (
                    <div className="pt-2 border-t border-stone-200/80 space-y-2 animate-fadeIn">
                      <span className="text-[10px] font-mono text-stone-600 block">
                        Select callback format to match what you saved in Square Dashboard:
                      </span>
                      
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleUpdateCallbackOverride(typeof window !== 'undefined' ? window.location.origin : '')}
                          className="px-2 py-1 rounded text-[10px] font-mono bg-white hover:bg-stone-100 border border-stone-200 text-stone-800 cursor-pointer"
                        >
                          Origin (No Slash)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUpdateCallbackOverride((typeof window !== 'undefined' ? window.location.origin : '') + '/')}
                          className="px-2 py-1 rounded text-[10px] font-mono bg-white hover:bg-stone-100 border border-stone-200 text-stone-800 cursor-pointer"
                        >
                          Origin With Slash (/)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUpdateCallbackOverride('https://hookandchain.co')}
                          className="px-2 py-1 rounded text-[10px] font-mono bg-white hover:bg-stone-100 border border-stone-200 text-stone-800 cursor-pointer"
                        >
                          hookandchain.co
                        </button>
                        {customCallbackOverride && (
                          <button
                            type="button"
                            onClick={() => handleUpdateCallbackOverride('')}
                            className="px-2 py-1 rounded text-[10px] font-mono bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 cursor-pointer"
                          >
                            Reset to Default
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 pt-1">
                        <input
                          type="text"
                          defaultValue={customCallbackOverride}
                          placeholder="Or paste exact Square Callback URL..."
                          className="flex-1 px-2.5 py-1 text-[10px] font-mono bg-white border border-stone-200 rounded-lg focus:outline-none focus:border-[#7A5D33]"
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              handleUpdateCallbackOverride(e.currentTarget.value);
                              showToast("Updated Square Callback URL");
                            }
                          }}
                        />
                        <button
                          type="button"
                          onClick={(e) => {
                            const input = e.currentTarget.previousElementSibling as HTMLInputElement;
                            if (input) {
                              handleUpdateCallbackOverride(input.value);
                              showToast("Updated Square Callback URL");
                            }
                          }}
                          className="px-2.5 py-1 text-[10px] font-mono font-bold bg-[#7A5D33] hover:bg-[#1C1917] text-white rounded-lg cursor-pointer"
                        >
                          Save
                        </button>
                      </div>

                      <p className="text-[9.5px] font-mono text-stone-500 leading-tight">
                        💡 Square requires this URL to <strong>strictly match</strong> an entry in <em>Square Developer Dashboard → Point of Sale API → Web Callback URLs</em>.
                      </p>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="text-[10px] font-mono text-stone-500 uppercase tracking-wider">
                    Manual 1-Tap Device Fallbacks:
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <a
                      href={iosDeepLinkUrl}
                      target="_top"
                      rel="noopener noreferrer"
                      onClick={() => {
                        try {
                          localStorage.setItem('hc_pending_pos_cart', JSON.stringify({
                            cart,
                            cartTotal,
                            marketId,
                            marketName,
                            customerName: customerName.trim() || "Walk-up Patron",
                            customerEmail: customerEmail.trim() || ""
                          }));
                        } catch (_) {}
                      }}
                      className="p-2.5 rounded-xl border border-stone-200 bg-[#FAF8F5] hover:bg-stone-100 text-[#1C1917] flex items-center justify-between text-xs font-mono font-medium transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Smartphone size={15} className="text-[#7A5D33]" />
                        <span className="font-bold">Open in iOS Square POS</span>
                      </span>
                      <ExternalLink size={12} className="text-stone-400" />
                    </a>

                    <a
                      href={androidDeepLinkUrl}
                      target="_top"
                      rel="noopener noreferrer"
                      onClick={() => {
                        try {
                          localStorage.setItem('hc_pending_pos_cart', JSON.stringify({
                            cart,
                            cartTotal,
                            marketId,
                            marketName,
                            customerName: customerName.trim() || "Walk-up Patron",
                            customerEmail: customerEmail.trim() || ""
                          }));
                        } catch (_) {}
                      }}
                      className="p-2.5 rounded-xl border border-stone-200 bg-[#FAF8F5] hover:bg-stone-100 text-[#1C1917] flex items-center justify-between text-xs font-mono font-medium transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Tablet size={15} className="text-[#7A5D33]" />
                        <span className="font-bold">Open in Android Square POS</span>
                      </span>
                      <ExternalLink size={12} className="text-stone-400" />
                    </a>
                  </div>
                </div>
              </div>
              </details>

              {/* Ready Link Direct Action (Fallback for popup blockers) */}
              {generatedCheckoutUrl && (
                <div className="p-3.5 bg-emerald-50 border border-emerald-300 rounded-2xl flex items-center justify-between gap-3 text-xs font-mono">
                  <div className="flex items-center gap-2 text-emerald-900">
                    <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                    <span>Square payment link ready</span>
                  </div>
                  <a
                    href={generatedCheckoutUrl}
                    target="_top"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2 bg-[#7A5D33] hover:bg-[#1C1917] text-white font-bold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer min-h-[40px] shrink-0"
                  >
                    <span>Proceed to Square</span>
                    <ExternalLink size={13} />
                  </a>
                </div>
              )}

              {/* RETRY PAYMENT FEEDBACK LOOP COMPONENT */}
              {paymentError && (
                <div 
                  role="alert"
                  aria-live="assertive"
                  className="p-4 sm:p-5 bg-rose-50 border-2 border-rose-300 rounded-2xl space-y-3 animate-fadeIn"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full bg-rose-100 flex items-center justify-center shrink-0 mt-0.5">
                      <AlertCircle size={18} className="text-rose-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-serif font-bold text-sm text-stone-900">Payment Generation Issue</h4>
                        <span className="text-[10px] font-mono uppercase bg-rose-200/80 text-rose-800 px-2 py-0.5 rounded font-bold">
                          Retry Ready
                        </span>
                      </div>
                      <p className="text-xs text-stone-700 mt-1 font-mono leading-relaxed break-words">
                        {paymentError}
                      </p>
                      <p className="text-[11px] text-stone-500 mt-1 font-sans">
                        Cart items and quantities are securely preserved. You can re-trigger payment immediately without reloading the page.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-rose-200">
                    <button
                      type="button"
                      onClick={() => handleRetryPayment()}
                      disabled={isProcessing}
                      className="flex-1 sm:flex-initial px-4 py-2.5 bg-[#1C1917] hover:bg-[#7A5D33] active:scale-95 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-all min-h-[44px] cursor-pointer shadow-sm disabled:opacity-50 font-sans uppercase tracking-wider"
                    >
                      <RefreshCw size={14} className={isProcessing ? "animate-spin" : ""} />
                      <span>{isProcessing ? "Retrying..." : "Retry Payment"}</span>
                    </button>

                    {tenderMethod !== "app_switch" && checkIsMobile() && (
                      <button
                        type="button"
                        onClick={() => {
                          setTenderMethod("app_switch");
                          setPaymentError(null);
                          triggerSquareCheckout("app_switch");
                        }}
                        disabled={isProcessing}
                        className="px-3.5 py-2.5 bg-white hover:bg-stone-100 text-[#7A5D33] border border-[#7A5D33]/30 font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all min-h-[44px] cursor-pointer active:scale-95"
                      >
                        <Smartphone size={14} />
                        <span>Try Tap to Pay (App)</span>
                      </button>
                    )}

                    {tenderMethod !== "square_link" && (
                      <button
                        type="button"
                        onClick={() => {
                          setTenderMethod("square_link");
                          setPaymentError(null);
                          triggerSquareCheckout("link");
                        }}
                        disabled={isProcessing}
                        className="px-3.5 py-2.5 bg-white hover:bg-stone-100 text-[#7A5D33] border border-[#7A5D33]/30 font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all min-h-[44px] cursor-pointer active:scale-95"
                      >
                        <ExternalLink size={14} />
                        <span>Try Square Link</span>
                      </button>
                    )}

                    {tenderMethod !== "card" && (
                      <button
                        type="button"
                        onClick={() => {
                          setTenderMethod("card");
                          setPaymentError(null);
                        }}
                        disabled={isProcessing}
                        className="px-3.5 py-2.5 bg-white hover:bg-stone-100 text-stone-700 border border-stone-200 font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all min-h-[44px] cursor-pointer active:scale-95"
                      >
                        <CreditCard size={14} />
                        <span>Manual Card Entry</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setPaymentError(null)}
                      className="px-3 py-2.5 text-stone-500 hover:text-stone-800 text-xs font-mono font-medium ml-auto cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}

              {/* Remote Commission & Patron Invoicing */}
              <StudioRemoteInvoice 
                cartData={{
                  cartItems: cart.map(c => ({
                    item: {
                      id: c.item.id,
                      name: c.item.name,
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
                showToast={showToast}
              />
            </div>

            {/* Modal Bottom Actions */}
            <div className="p-5 border-t border-[#1C1917]/10 bg-white sticky bottom-0 z-20 space-y-2">
              {tenderMethod === "app_switch" ? (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => triggerSquareCheckout("app_switch")}
                    disabled={isProcessing || cart.length === 0}
                    className="w-full py-4 rounded-2xl bg-[#7A5D33] hover:bg-[#1C1917] active:scale-[0.99] text-white font-bold text-sm cursor-pointer shadow-md transition-all disabled:opacity-50 min-h-[48px] flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <ArtisanBagIcon size={18} />
                    <span>
                      {isProcessing
                        ? "Opening the Square app…"
                        : `Charge $${cartTotal.toFixed(2)} in Square`}
                    </span>
                  </button>

                  <div className="pt-0.5 text-center">
                    <a
                      href={checkIsAndroid() ? androidDeepLinkUrl : iosDeepLinkUrl}
                      target="_top"
                      onClick={() => {
                        try {
                          localStorage.setItem('hc_pending_pos_cart', JSON.stringify({
                            cart,
                            cartTotal,
                            marketId,
                            marketName,
                            customerName: customerName.trim() || "Walk-up Patron",
                            customerEmail: customerEmail.trim() || ""
                          }));
                        } catch (_) {}
                      }}
                      className="inline-flex w-full py-3 items-center justify-center gap-2 text-xs font-mono font-bold text-[#7A5D33] hover:text-[#1C1917] bg-[#7A5D33]/10 hover:bg-[#7A5D33]/15 rounded-xl transition-all border border-[#7A5D33]/20 cursor-pointer text-center"
                    >
                      <Smartphone size={14} />
                      <span>Square app didn’t open? Tap here</span>
                    </a>
                  </div>
                </div>
              ) : tenderMethod === "square_link" ? (
                <button
                  type="button"
                  onClick={() => triggerSquareCheckout("link")}
                  disabled={isProcessing || cart.length === 0}
                  className="w-full py-4 rounded-2xl bg-[#7A5D33] hover:bg-[#1C1917] active:scale-[0.99] text-white font-bold text-sm cursor-pointer shadow-md transition-all disabled:opacity-50 min-h-[48px] flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <ExternalLink size={18} />
                  <span>
                    {isProcessing
                      ? "Making the pay link…"
                      : `Open pay link for $${cartTotal.toFixed(2)}`}
                  </span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={isProcessing || cart.length === 0 || (!posCardInstance || isPosSquareInitializing)}
                  className="w-full py-4 rounded-2xl bg-[#1C1917] hover:bg-[#7A5D33] active:scale-[0.99] text-white font-bold text-sm cursor-pointer shadow-md transition-all disabled:opacity-50 min-h-[48px]"
                >
                  {isProcessing
                    ? "Charging the card…"
                    : `Charge $${cartTotal.toFixed(2)} to card`}
                </button>
              )}
            </div>
          </form>
        </div>,
        document.body
      )}

      {/* Edit Bag Stock/Price Modal */}
      {editingItem && typeof document !== "undefined" && createPortal(
        <div 
          className="fixed inset-0 z-[9999999] flex items-center justify-center p-3 sm:p-4 bg-stone-950/75 backdrop-blur-sm overflow-y-auto"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingItem(null);
          }}
        >
          <form 
            onSubmit={handleSaveEdit}
            className="bg-white text-[#1C1917] w-full sm:max-w-sm rounded-3xl p-6 shadow-2xl border border-[#1C1917]/10 space-y-4 animate-fadeIn my-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#1C1917]/10">
              <h3 className="font-serif text-xl text-[#1C1917]">Change bag</h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="w-8 h-8 rounded-xl bg-[#FAF8F5] hover:bg-stone-200 text-[#1C1917]/60 font-bold text-xs flex items-center justify-center cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            
            <div className="space-y-3 font-mono text-xs">
              <div>
                <label className="block text-sm text-[#1C1917]/80 mb-1">Name</label>
                <input
                  type="text"
                  value={editingItem.name}
                  onChange={e => setEditingItem({ ...editingItem, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#1C1917]/15 rounded-xl text-sm font-sans font-bold min-h-[44px]"
                />
              </div>
              <div>
                <label className="block text-sm text-[#1C1917]/80 mb-1">Price ($)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={editingItem.retailPrice ?? editingItem.price ?? 0}
                  onChange={e => {
                    const val = Number(e.target.value) || 0;
                    setEditingItem({ ...editingItem, retailPrice: val, price: val });
                  }}
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#1C1917]/15 rounded-xl text-sm font-bold min-h-[44px]"
                />
              </div>
              <div>
                <label className="block text-sm text-[#1C1917]/80 mb-1">How many you have</label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={editingItem.stock ?? editingItem.Current_Stock ?? 0}
                  onChange={e => {
                    const val = Number(e.target.value) || 0;
                    setEditingItem({ ...editingItem, stock: val, Current_Stock: val });
                  }}
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#1C1917]/15 rounded-xl text-sm font-bold min-h-[44px]"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3.5 rounded-xl bg-[#1C1917] hover:bg-[#7A5D33] text-white font-medium text-sm cursor-pointer shadow-sm transition-all mt-2 min-h-[48px]"
            >
              Save
            </button>
          </form>
        </div>,
        document.body
      )}

      {/* POS Deep-Link & Device Diagnostic Modal */}
      {showDiagnosticsModal && diagnosticsReport && typeof document !== "undefined" && createPortal(
        <div 
          className="fixed inset-0 z-[9999999] flex items-center justify-center p-3 sm:p-4 bg-stone-950/75 backdrop-blur-sm overflow-y-auto"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowDiagnosticsModal(false);
          }}
        >
          <div className="bg-white rounded-3xl p-5 sm:p-6 w-full max-w-xl shadow-2xl border border-[#1C1917]/10 my-auto animate-scaleUp max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#1C1917]/10">
              <div className="flex items-center gap-2">
                <Activity size={20} className="text-[#7A5D33]" />
                <h3 className="font-serif font-bold text-base sm:text-lg text-[#1C1917]">Card reader help</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowDiagnosticsModal(false)}
                className="w-8 h-8 rounded-xl bg-[#FAF8F5] hover:bg-stone-200 text-[#1C1917]/60 font-bold text-xs flex items-center justify-center cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Status Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs font-mono">
              <div className="p-3 bg-[#FAF8F5] rounded-xl border border-stone-200/60">
                <span className="text-[10px] text-stone-500 block uppercase">Detected OS</span>
                <span className="font-bold text-[#1C1917] mt-0.5 block truncate">{diagnosticsReport.detectedEnvironment}</span>
              </div>
              <div className="p-3 bg-[#FAF8F5] rounded-xl border border-stone-200/60">
                <span className="text-[10px] text-stone-500 block uppercase">Frame Context</span>
                <span className={`font-bold mt-0.5 block truncate ${diagnosticsReport.isIframe ? 'text-amber-700' : 'text-emerald-700'}`}>
                  {diagnosticsReport.isIframe ? 'Inside Iframe' : 'Top Window'}
                </span>
              </div>
              <div className="p-3 bg-[#FAF8F5] rounded-xl border border-stone-200/60 col-span-2 sm:col-span-1">
                <span className="text-[10px] text-stone-500 block uppercase">Screen / Touch</span>
                <span className="font-bold text-[#1C1917] mt-0.5 block truncate">
                  {diagnosticsReport.screenWidth}x{diagnosticsReport.screenHeight} ({diagnosticsReport.maxTouchPoints} pts)
                </span>
              </div>
            </div>

            {/* Recommendations & Warnings */}
            {diagnosticsReport.recommendations.length > 0 && (
              <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-2xl space-y-2 text-xs font-mono text-amber-950">
                <div className="flex items-center gap-1.5 font-bold">
                  <AlertTriangle size={15} className="text-amber-700 shrink-0" />
                  <span>Studio Compatibility Notes</span>
                </div>
                <ul className="space-y-1.5 list-disc pl-4 text-[11px] leading-relaxed">
                  {diagnosticsReport.recommendations.map((rec, i) => (
                    <li key={i}>{rec}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Live Interactive Trigger Tests */}
            <div className="space-y-2">
              <span className="text-xs font-mono font-bold text-stone-700 block uppercase tracking-wider">
                Live URL Scheme Execution Tests:
              </span>
              
              <div className="space-y-2">
                <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-mono">
                  <div>
                    <span className="font-bold text-[#1C1917] block">iOS Custom Scheme:</span>
                    <span className="text-[10px] text-stone-500">square-commerce-v1://payment/create</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        triggerTopLevelDeepLink(diagnosticsReport.iosDeepLink);
                        showToast("📱 Triggered iOS square-commerce-v1://");
                      }}
                      className="px-3 py-1.5 bg-[#7A5D33] hover:bg-[#1C1917] text-white rounded-lg font-bold text-xs cursor-pointer transition-colors"
                    >
                      Trigger Scheme
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(diagnosticsReport.iosDeepLink);
                        showToast("📋 Copied iOS Deep Link URI");
                      }}
                      className="p-1.5 bg-white border border-stone-200 rounded-lg text-stone-600 hover:text-black cursor-pointer"
                      title="Copy iOS Deep Link"
                    >
                      <Copy size={14} />
                    </button>
                  </div>
                </div>

                <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-mono">
                  <div>
                    <span className="font-bold text-[#1C1917] block">Android Chrome Intent:</span>
                    <span className="text-[10px] text-stone-500">intent:#Intent;action=com.squareup.pos.action.CHARGE;...</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        triggerTopLevelDeepLink(diagnosticsReport.androidDeepLink);
                        showToast("📱 Triggered Android Intent");
                      }}
                      className="px-3 py-1.5 bg-[#7A5D33] hover:bg-[#1C1917] text-white rounded-lg font-bold text-xs cursor-pointer transition-colors"
                    >
                      Trigger Scheme
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(diagnosticsReport.androidDeepLink);
                        showToast("📋 Copied Android Deep Link URI");
                      }}
                      className="p-1.5 bg-white border border-stone-200 rounded-lg text-stone-600 hover:text-black cursor-pointer"
                      title="Copy Android Intent Link"
                    >
                      <Copy size={14} />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Direct Safari Breakout Action */}
            <div className="p-3.5 bg-stone-100 rounded-2xl border border-stone-200/80 flex items-center justify-between gap-3 text-xs font-mono">
              <div className="min-w-0">
                <span className="font-bold text-[#1C1917] block">Native Mobile Safari Launcher</span>
                <span className="text-[10px] text-stone-500 block truncate">Opens top-level tab to guarantee Apple protocol execution</span>
              </div>
              <a
                href={window.location.href}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-2 bg-stone-900 hover:bg-[#7A5D33] text-white rounded-xl font-bold flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
              >
                <Compass size={14} />
                <span>Open Safari</span>
              </a>
            </div>

            {/* Web Callback URL Verification & Quick Copy */}
            <div className="p-3.5 bg-white rounded-2xl border border-stone-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-xs text-[#1C1917] font-mono flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  Active Square Web Callback URL:
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(posCallbackUrl);
                    showToast("📋 Copied Square Callback URL to clipboard!");
                  }}
                  className="px-2.5 py-1 text-[10px] font-mono font-bold bg-stone-100 hover:bg-stone-200 rounded-lg text-stone-800 flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Copy size={11} />
                  <span>Copy URL</span>
                </button>
              </div>

              <div className="p-2 bg-stone-50 rounded-xl border border-stone-200 text-[10px] font-mono text-stone-700 break-all select-all font-semibold">
                {posCallbackUrl}
              </div>

              <div className="text-[10px] font-mono text-stone-500 space-y-1">
                <p>
                  <strong>Must match Square Developer Portal:</strong> Applications &rarr; Point of Sale API &rarr; Web Callback URLs.
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => handleUpdateCallbackOverride(typeof window !== 'undefined' ? window.location.origin : '')}
                    className="px-2 py-0.5 rounded text-[9.5px] font-mono bg-stone-100 hover:bg-stone-200 border border-stone-200 text-stone-800 cursor-pointer"
                  >
                    Set Origin (No Slash)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateCallbackOverride((typeof window !== 'undefined' ? window.location.origin : '') + '/')}
                    className="px-2 py-0.5 rounded text-[9.5px] font-mono bg-stone-100 hover:bg-stone-200 border border-stone-200 text-stone-800 cursor-pointer"
                  >
                    Set Origin (With Slash /)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateCallbackOverride('https://hookandchain.co')}
                    className="px-2 py-0.5 rounded text-[9.5px] font-mono bg-stone-100 hover:bg-stone-200 border border-stone-200 text-stone-800 cursor-pointer"
                  >
                    Set hookandchain.co
                  </button>
                </div>
              </div>
            </div>

            {/* Raw Diagnostic Metadata Collapsible */}
            <details className="text-[10px] font-mono text-stone-600 bg-stone-50 p-2.5 rounded-xl border border-stone-200">
              <summary className="cursor-pointer font-bold select-none text-stone-700">Raw Diagnostic Metadata &amp; Client ID</summary>
              <pre className="mt-2 p-2 bg-white rounded border border-stone-200 overflow-x-auto text-[9px] text-stone-800 whitespace-pre-wrap">
                {JSON.stringify({
                  timestamp: diagnosticsReport.timestamp,
                  userAgent: diagnosticsReport.userAgent,
                  platform: diagnosticsReport.platform,
                  maxTouchPoints: diagnosticsReport.maxTouchPoints,
                  clientId: squareClientId,
                  callbackUrl: posCallbackUrl
                }, null, 2)}
              </pre>
            </details>

            <button
              type="button"
              onClick={() => setShowDiagnosticsModal(false)}
              className="w-full py-3 rounded-xl bg-stone-200 hover:bg-stone-300 text-stone-800 font-bold text-xs uppercase tracking-wider cursor-pointer transition-colors"
            >
              Close
            </button>
          </div>
        </div>,
        document.body
      )}

      {/* Quick Add Market Modal in POS */}
      {isQuickAddMarketOpen && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[999999] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-7 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div>
                <h3 className="font-serif text-xl text-stone-900">New market</h3>
                <p className="text-xs text-stone-500 font-sans mt-0.5">Sales you ring up will be saved under this market.</p>
              </div>
              <button
                type="button"
                onClick={() => setIsQuickAddMarketOpen(false)}
                className="p-1.5 text-stone-400 hover:text-stone-700 rounded-full hover:bg-stone-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleQuickAddMarket} className="space-y-3.5 text-xs font-sans">
              <div>
                <label className="block text-stone-700 text-sm mb-1">Market name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Quarterly Market, Gay Bingo, S4 Pop-up"
                  value={quickMarketName}
                  onChange={(e) => setQuickMarketName(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#7A5D33]"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-stone-700 text-sm mb-1">Where <span className="text-stone-500">(optional)</span></label>
                <input
                  type="text"
                  placeholder="e.g. Quarterly Coffee, S4 Rose Room, Dallas 75219"
                  value={quickMarketLocation}
                  onChange={(e) => setQuickMarketLocation(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#7A5D33]"
                />
              </div>

              <div className="pt-2 border-t border-stone-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsQuickAddMarketOpen(false)}
                  className="px-4 py-2 border border-stone-200 rounded-xl text-stone-600 hover:bg-stone-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingQuickMarket || !quickMarketName.trim()}
                  className="px-5 py-2 bg-[#7A5D33] hover:bg-[#006666] text-white rounded-xl font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isSavingQuickMarket ? "Saving…" : "Add market"}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );

  if (isModal) {
    return (
      <div className="fixed inset-0 z-[999990] bg-stone-900/60 backdrop-blur-xs overflow-y-auto flex items-start justify-center p-0 sm:p-4 md:p-6">
        {content}
      </div>
    );
  }

  return content;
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
