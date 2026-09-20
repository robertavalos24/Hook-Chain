import React, { useState, useEffect, useCallback, useMemo } from "react";
import ReactDOM from "react-dom/client";
import { createPortal } from "react-dom";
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
  X 
} from "lucide-react";

interface BagItem {
  id: string;
  name: string;
  retailPrice: number;
  stock: number;
  isCustom?: boolean;
  imageUrl?: string;
}

interface CartItem {
  item: BagItem;
  quantity: number;
}

export const MarketsRegisterManager: React.FC<{onExit?: () => void; isModal?: boolean}> = ({onExit, isModal = false}) => {
  const [marketName, setMarketName] = useState<string>("Local Market");
  const [marketId, setMarketId] = useState<string>("market-local");
  const [markets, setMarkets] = useState<any[]>([]);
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
  const [editingItem, setEditingItem] = useState<BagItem | null>(null);
  const [isOfflineMode, setIsOfflineMode] = useState(!navigator.onLine);
  const [offlineQueue, setOfflineQueue] = useState<any[]>([]);

  // Mobile & iPad Responsive UX State
  const [mobileTab, setMobileTab] = useState<"catalog" | "cart">("catalog");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [showQuickAdd, setShowQuickAdd] = useState<boolean>(false);
  
  // Real-time toast notifications
  const showToast = (msg: string) => {
    if (typeof window !== "undefined" && (window as any).HookAndChainToast) {
      (window as any).HookAndChainToast.show(msg);
    } else {
      alert(msg);
    }
  };

  const fetchInventory = useCallback(async () => {
    try {
      const res = await fetch("/api/bags");
      const data = await res.json();
      if (data.success && data.data) {
        setInventory(data.data.map((b: any) => ({
          id: b.id,
          name: b.name,
          imageUrl: b.imageUrl || undefined,
          retailPrice: (() => {
            const priceRaw = b.retailPrice ?? b.price ?? b.salePrice ?? (Number(b.retailSurcharge) > 0 ? Number(b.retailSurcharge) : Number(b.unitCost || 0));
            return typeof priceRaw === 'number' ? priceRaw : (parseFloat(String(priceRaw).replace(/[^0-9.]/g, '')) || 0);
          })(),
          stock: typeof b.stock === 'number' ? b.stock : (b.quantity !== undefined ? parseInt(b.quantity) : (!isNaN(parseInt(b.stock)) ? parseInt(b.stock) : 1))
        })));
      }
    } catch (err) {
      console.warn("Failed to fetch live inventory. Using local cache if available.");
      try {
        const stored = JSON.parse(localStorage.getItem("hc_materials") || "[]");
        const readyMade = stored.filter(m => m.retailType === "ready-made" || m.retailType === "bag" || m.category === "Ready-Made Items" || m.category === "Ready-Made" || m.category === "Ready-Made Bags");
        setInventory(readyMade.map((b: any) => ({
          id: b.id,
          name: b.name,
          imageUrl: b.imageUrl || undefined,
          retailPrice: (() => {
            const priceRaw = b.retailPrice ?? b.price ?? b.salePrice ?? (Number(b.retailSurcharge) > 0 ? Number(b.retailSurcharge) : Number(b.unitCost || 0));
            return typeof priceRaw === 'number' ? priceRaw : (parseFloat(String(priceRaw).replace(/[^0-9.]/g, '')) || 0);
          })(),
          stock: typeof b.stock === 'number' ? b.stock : (b.quantity !== undefined ? parseInt(b.quantity) : (!isNaN(parseInt(b.stock)) ? parseInt(b.stock) : 1))
        })));
      } catch (e) {}
    }
  }, []);


  useEffect(() => {
    fetchInventory();
    try {
      const globalMarkets = (window as any).__appMarkets;
      const stored = JSON.parse(localStorage.getItem("hc_markets") || "[]");
      const combined = (globalMarkets && globalMarkets.length > 0) ? globalMarkets : stored;
      const active = combined.filter((m: any) => m.status !== 'cancelled' && m.status !== 'completed');
      
      setMarkets(active);
      if (active.length > 0) {
        setMarketName(active[0].name);
        setMarketId(active[0].id);
      }
    } catch (err) {
      console.warn("Failed to load markets", err);
    }
    fetch('/api/config/square')
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setSquareConfig(data);
        }
      })
      .catch(err => console.error("Failed to load Square config", err));
    
    // Handle Square POS App Switch Callback
    const urlParams = new URLSearchParams(window.location.search);
    const dataParam = urlParams.get('data');
    if (dataParam) {
      try {
        const decoded = JSON.parse(decodeURIComponent(dataParam));
        if (decoded.error_code) {
          showToast("❌ Square Error: " + decoded.error_code);
          localStorage.removeItem('hc_pending_pos_cart');
        } else if (decoded.transaction_id || decoded.client_transaction_id) {
          showToast("✅ Payment Successful via Square POS!");
          
          // Restore cart from localStorage
          const pendingStr = localStorage.getItem('hc_pending_pos_cart');
          if (pendingStr) {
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
                customerName: pending.customerName || "Walk-up Customer",
                customerEmail: pending.customerEmail || ""
              })
            }).then(res => res.json()).then(data => {
               if(data.success) {
                 showToast("✅ Inventory atomically decremented.");
                 window.dispatchEvent(new CustomEvent("hc_inventory_sync_requested"));
               }
            }).catch(e => console.error(e));
            localStorage.removeItem('hc_pending_pos_cart');
          }
        }
        
        // Clean up URL
        const newUrl = window.location.pathname + window.location.hash;
        window.history.replaceState({}, document.title, newUrl);
      } catch(e) {
        console.error("Failed to parse Square callback", e);
      }
    }
    
    const handleOnline = () => setIsOfflineMode(false);

    const handleOffline = () => setIsOfflineMode(true);
    
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [fetchInventory]);

  const addToCart = (item: BagItem) => {
    setCart(prev => {
      const existing = prev.find(c => c.item.id === item.id);
      if (existing) {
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
    setCart(prev => prev.map(c => c.item.id === id ? { ...c, quantity: qty } : c));
  };

  const cartSubtotal = useMemo(() => {
    return cart.reduce((sum, c) => sum + (c.item.retailPrice * c.quantity), 0);
  }, [cart]);

  const cartTotal = useMemo(() => {
    return Math.max(0, cartSubtotal - customDiscount);
  }, [cartSubtotal, customDiscount]);

  const totalItems = useMemo(() => {
    return cart.reduce((sum, c) => sum + c.quantity, 0);
  }, [cart]);

  const handleRingUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    setIsProcessing(true);
    
    // Attempt App Switch for POS environments (iOS / Android)
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const isAndroid = /android/i.test(navigator.userAgent);
    
    if (isIOS || isAndroid) {
      // Save cart state before leaving the app
      localStorage.setItem('hc_pending_pos_cart', JSON.stringify({
        cart, cartTotal, isDeposit, customerName, customerEmail, marketId, marketName
      }));
      
      const receiptNotes = cart.map(item => `${item.quantity}x ${item.name}`).join(", ");
      
      const parameters = {
        amount_money: {
          amount: Math.round(cartTotal * 100),
          currency_code: "USD"
        },
        notes: receiptNotes + (isDeposit ? " (Deposit)" : ""),
        callback_url: window.location.origin + window.location.pathname,
        client_id: squareConfig?.applicationId || "sq0idp-YOUR_APP_ID",
        version: "1.3",
        options: {
          supported_tender_types: ["CREDIT_CARD", "CASH", "OTHER", "SQUARE_GIFT_CARD", "CARD_ON_FILE"]
        }
      };
      window.location.href = "square-commerce-v1://payment/create?data=" + encodeURIComponent(JSON.stringify(parameters));
      setTimeout(() => setIsProcessing(false), 2000);
      return;
    }

    // Fallback for Web POS (Terminal API / Online Checkout Link)
    try {
      const res = await fetch("/api/square/create-checkout-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: cart.map(c => ({
            id: c.item.id,
            name: c.item.name,
            price: c.item.retailPrice,
            quantity: c.quantity
          })),
          successUrl: window.location.href,
          cancelUrl: window.location.href
        })
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
        return;
      } else {
        throw new Error(data.error || "Failed to generate checkout link.");
      }
    } catch (err: any) {
      console.error(err);
      setIsProcessing(false);
      showToast("❌ Gateway Error: " + (err.message || "Failed to connect to Square."));
      return;
    }
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    setInventory(prev => prev.map(item => item.id === editingItem.id ? editingItem : item));
    setEditingItem(null);
    showToast(`Updated ${editingItem.name}`);
  };

  const filteredInventory = useMemo(() => {
    return inventory.filter(item => {
      const matchesStock = showOutOfStock || item.stock > 0;
      if (!matchesStock) return false;
      if (!searchQuery.trim()) return true;
      return item.name.toLowerCase().includes(searchQuery.trim().toLowerCase());
    });
  }, [inventory, showOutOfStock, searchQuery]);

  const content = (
    <div className={`w-full max-w-7xl mx-auto flex flex-col gap-4 p-3 sm:p-5 md:p-8 font-sans pb-24 md:pb-8 ${isModal ? 'bg-stone-50 min-h-screen sm:min-h-0 sm:rounded-3xl sm:my-8 sm:border sm:border-stone-200 sm:shadow-2xl' : ''}`}>
      {/* Top Header Bar */}
      <header className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-stone-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {onExit && (
            <button 
              onClick={onExit} 
              className="w-10 h-10 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-stone-100 hover:bg-stone-200 active:bg-stone-300 text-stone-700 transition-colors"
              title="Return"
            >
              <ArrowLeft size={18} />
            </button>
          )}
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg sm:text-xl font-black text-stone-900 tracking-tight">Studio Point of Sale</h2>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-widest ${isOfflineMode ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}`}>
                {isOfflineMode ? 'Offline' : 'Online'}
              </span>
            </div>
            <div className="flex items-center gap-2 mt-1">
              {markets.length > 0 ? (
                <select
                  value={marketId}
                  onChange={(e) => {
                    const selected = markets.find(m => String(m.id) === e.target.value);
                    if (selected) {
                      setMarketId(selected.id);
                      setMarketName(selected.name);
                    }
                  }}
                  className="bg-transparent border-b border-stone-300 text-stone-900 font-bold text-xs sm:text-sm focus:outline-none focus:border-stone-900 transition-colors cursor-pointer py-0.5"
                >
                  {markets.map(m => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </select>
              ) : (
                <input 
                  type="text" 
                  value={marketName}
                  onChange={(e) => setMarketName(e.target.value)}
                  className="bg-transparent border-b border-stone-300 text-stone-700 font-bold text-xs sm:text-sm focus:outline-none focus:border-stone-900 transition-colors py-0.5"
                />
              )}
            </div>
          </div>
        </div>

        {/* Mobile View Toggle & Action Header Buttons */}
        <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
          {/* Mobile Tab Switcher (Visible strictly on small mobile screens < 768px) */}
          <div className="flex md:hidden bg-stone-100 p-1 rounded-xl border border-stone-200">
            <button
              type="button"
              onClick={() => setMobileTab("catalog")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all min-h-[36px] ${
                mobileTab === "catalog" 
                  ? "bg-white text-stone-950 shadow-xs" 
                  : "text-stone-500 hover:text-stone-800"
              }`}
            >
              <Layers size={14} />
              Catalog
            </button>
            <button
              type="button"
              onClick={() => setMobileTab("cart")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all min-h-[36px] ${
                mobileTab === "cart" 
                  ? "bg-white text-stone-950 shadow-xs" 
                  : "text-stone-500 hover:text-stone-800"
              }`}
            >
              <ShoppingCart size={14} />
              Cart ({totalItems})
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowQuickAdd(!showQuickAdd)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors min-h-[44px] ${
                showQuickAdd 
                  ? "bg-amber-50 border-amber-300 text-amber-900" 
                  : "bg-white border-stone-200 text-stone-700 hover:bg-stone-50"
              }`}
              title="Custom Item"
            >
              <Plus size={14} />
              <span className="hidden sm:inline">Custom Item</span>
            </button>
            {cart.length > 0 && (
              <button
                onClick={() => setCart([])}
                className="w-10 h-10 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-stone-100 hover:bg-rose-50 text-stone-400 hover:text-rose-600 transition-colors"
                title="Clear Cart"
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Quick Add Custom Item Collapsible Panel */}
      {showQuickAdd && (
        <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-stone-200 animate-in fade-in-50">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-black text-stone-600 uppercase tracking-wider flex items-center gap-2">
              <Sparkles size={14} className="text-amber-600" />
              Quick Custom Item (Uninventoried)
            </h3>
            <button 
              type="button" 
              onClick={() => setShowQuickAdd(false)}
              className="text-stone-400 hover:text-stone-700 p-1"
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
              addToCart({
                id: `custom_${Date.now()}`,
                name: nameInput.value,
                retailPrice: Number(priceInput.value),
                stock: 1,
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
              placeholder="Item Name (e.g. Bespoke Strap)" 
              required 
              className="flex-1 bg-stone-50 border border-stone-200 rounded-xl px-4 py-3 text-sm font-bold text-stone-900 outline-none focus:border-stone-400 placeholder:font-normal min-h-[44px]" 
            />
            <div className="relative sm:w-36">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400 text-sm font-bold">$</span>
              <input 
                type="number" 
                name="itemPrice" 
                min="0" 
                step="any" 
                placeholder="0.00" 
                required 
                className="w-full bg-stone-50 border border-stone-200 rounded-xl pl-8 pr-3 py-3 text-sm font-bold text-stone-900 outline-none focus:border-stone-400 placeholder:font-normal min-h-[44px]" 
              />
            </div>
            <button 
              type="submit" 
              className="bg-stone-900 hover:bg-stone-800 text-white font-bold px-6 py-3 rounded-xl transition-colors min-h-[44px] flex items-center justify-center gap-1.5 shrink-0"
            >
              <Plus size={16} />
              Add to Cart
            </button>
          </form>
        </div>
      )}

      {/* Main Two-Column Layout (Responsive: Stacked on Mobile with Tab Switcher, Side-by-Side on iPad/Desktop) */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 md:gap-6 items-start">
        
        {/* CATALOG / INVENTORY COLUMN (md:col-span-7 lg:col-span-7) */}
        <div className={`md:col-span-7 lg:col-span-7 flex flex-col gap-4 ${mobileTab === "cart" ? "hidden md:flex" : "flex"}`}>
          <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-stone-200 flex flex-col">
            
            {/* Search & Stock Filter Header */}
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between mb-4">
              <div className="relative flex-1">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search market inventory..."
                  className="w-full bg-stone-50 border border-stone-200 rounded-xl pl-10 pr-8 py-2.5 text-sm font-medium text-stone-900 outline-none focus:border-stone-400 placeholder:text-stone-400 min-h-[44px]"
                />
                {searchQuery && (
                  <button 
                    type="button" 
                    onClick={() => setSearchQuery("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
              <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-stone-600 min-h-[44px] select-none">
                  <input 
                    type="checkbox" 
                    checked={showOutOfStock}
                    onChange={(e) => setShowOutOfStock(e.target.checked)}
                    className="w-4 h-4 rounded border-stone-300 text-stone-900 focus:ring-stone-900"
                  />
                  <span>Show Out of Stock</span>
                </label>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1.5 rounded-lg border border-emerald-100">
                  {filteredInventory.length} Available
                </span>
              </div>
            </div>

            {/* Inventory Items List (Touch friendly with large tap cards) */}
            <div className="overflow-y-auto space-y-2.5 max-h-[68vh] pr-1">
              {filteredInventory.length === 0 ? (
                <div className="py-12 px-4 text-center text-stone-400 space-y-2">
                  <Package size={36} className="mx-auto opacity-30" />
                  <p className="text-sm font-bold">
                    {searchQuery ? `No bags match "${searchQuery}"` : `No bags in stock`}
                  </p>
                  {searchQuery && (
                    <button 
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="text-xs text-amber-700 font-bold underline"
                    >
                      Clear search filter
                    </button>
                  )}
                </div>
              ) : (
                filteredInventory.map(item => {
                  const isInStock = item.stock > 0;
                  const itemInCart = cart.find(c => c.item.id === item.id);
                  return (
                    <div 
                      key={item.id} 
                      className={`group flex items-center justify-between p-3 sm:p-3.5 rounded-2xl border transition-all ${
                        itemInCart 
                          ? "bg-amber-50/40 border-amber-200" 
                          : "bg-stone-50 border-stone-200/80 hover:bg-stone-100/60"
                      } ${!isInStock ? "opacity-60" : ""}`}
                    >
                      <div 
                        className="flex-1 min-w-0 pr-3 cursor-pointer flex items-center gap-3" 
                        onClick={() => isInStock && addToCart(item)}
                      >
                        {item.imageUrl ? (
                          <img 
                            src={item.imageUrl} 
                            alt={item.name} 
                            data-hover-preview={item.imageUrl}
                            data-preview-title={item.name}
                            data-preview-price={`$${item.retailPrice}`}
                            data-preview-badge={`${item.stock} in stock`}
                            className="w-12 h-12 sm:w-14 sm:h-14 object-cover rounded-xl bg-stone-200 shrink-0 border border-stone-200/80 cursor-zoom-in transition-transform duration-200 hover:scale-105" 
                          />
                        ) : (
                          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-stone-200 flex items-center justify-center shrink-0 border border-stone-200/80">
                            <Package size={22} className="text-stone-400" />
                          </div>
                        )}
                        <div className="truncate">
                          <div className="font-bold text-stone-900 text-sm sm:text-base truncate leading-snug">
                            {item.name}
                          </div>
                          <div className="flex items-center gap-2 text-xs text-stone-500 font-medium mt-0.5">
                            <span className="font-extrabold text-stone-900 text-sm">${item.retailPrice}</span>
                            <span>•</span>
                            <span className={isInStock ? "text-stone-600" : "text-rose-600 font-bold"}>
                              {item.stock} in stock
                            </span>
                            {itemInCart && (
                              <span className="ml-1 bg-amber-200/70 text-amber-900 px-1.5 py-0.5 rounded text-[10px] font-black">
                                In Cart ({itemInCart.quantity})
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button 
                          onClick={() => setEditingItem(item)}
                          className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl bg-white border border-stone-200 flex items-center justify-center text-stone-400 hover:text-stone-900 hover:border-stone-400 transition-colors shadow-xs"
                          title="Edit Stock or Price"
                        >
                          <Edit2 size={15} />
                        </button>
                        <button 
                          onClick={() => addToCart(item)}
                          disabled={!isInStock}
                          className="px-3.5 py-2.5 min-h-[44px] rounded-xl bg-stone-900 hover:bg-stone-800 active:scale-95 text-white font-bold text-xs sm:text-sm shadow-xs transition-all disabled:opacity-40 disabled:active:scale-100 disabled:cursor-not-allowed flex items-center gap-1"
                        >
                          <Plus size={15} />
                          <span>Add</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* CART & SUMMARY COLUMN (md:col-span-5 lg:col-span-5) */}
        <div className={`md:col-span-5 lg:col-span-5 flex flex-col gap-4 ${mobileTab === "catalog" ? "hidden md:flex" : "flex"}`}>
          <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-stone-200 flex flex-col">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-stone-100">
              <div className="flex items-center gap-2">
                <ShoppingCart size={18} className="text-stone-700" />
                <h3 className="text-xs sm:text-sm font-black text-stone-900 uppercase tracking-wider">
                  Active Cart ({totalItems})
                </h3>
              </div>
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCart([])}
                  className="text-xs font-bold text-rose-600 hover:text-rose-800 transition-colors py-1 px-2 rounded-lg hover:bg-rose-50"
                >
                  Empty Cart
                </button>
              )}
            </div>

            {/* Cart Items List */}
            <div className="bg-stone-50 rounded-xl border border-stone-200/80 min-h-[160px] p-3 sm:p-3.5 flex flex-col mb-4">
              {cart.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-stone-400 py-8 space-y-2">
                  <Package size={32} className="opacity-20" />
                  <p className="text-sm font-bold">Cart is empty</p>
                  <p className="text-xs text-stone-400">Tap items from catalog to ring up</p>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[38vh] overflow-y-auto pr-1">
                  {cart.map(c => (
                    <div key={c.item.id} className="flex items-center justify-between bg-white p-3 rounded-xl border border-stone-200/80 shadow-xs">
                      <div className="flex-1 pr-3 truncate">
                        <div className="font-bold text-stone-900 truncate text-sm">{c.item.name}</div>
                        <div className="text-xs text-stone-500 font-medium">
                          ${c.item.retailPrice} each • ${(c.item.retailPrice * c.quantity).toFixed(2)}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 bg-stone-100 p-1 rounded-xl">
                        <button 
                          onClick={() => updateCartQuantity(c.item.id, c.quantity - 1)} 
                          className="w-8 h-8 min-w-[32px] min-h-[32px] flex items-center justify-center bg-white rounded-lg shadow-xs font-black hover:bg-stone-50 text-stone-700 transition-colors active:scale-95"
                          title="Decrease"
                        >
                          <Minus size={14} />
                        </button>
                        <span className="font-black text-sm w-6 text-center text-stone-900">{c.quantity}</span>
                        <button 
                          onClick={() => updateCartQuantity(c.item.id, c.quantity + 1)} 
                          className="w-8 h-8 min-w-[32px] min-h-[32px] flex items-center justify-center bg-white rounded-lg shadow-xs font-black hover:bg-stone-50 text-stone-700 transition-colors active:scale-95"
                          title="Increase"
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Quick Discount Presets (iPad / Mobile friendly rapid tap chips) */}
            <div className="mb-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-black text-stone-500 uppercase tracking-wider flex items-center gap-1.5">
                  <Tag size={13} />
                  Market Discounts
                </span>
                {customDiscount > 0 && (
                  <button 
                    type="button" 
                    onClick={() => setCustomDiscount(0)}
                    className="text-[11px] font-bold text-rose-600 hover:underline"
                  >
                    Reset Discount
                  </button>
                )}
              </div>
              <div className="grid grid-cols-4 gap-2">
                {[5, 10, 15, 20].map((disc) => (
                  <button
                    key={disc}
                    type="button"
                    onClick={() => setCustomDiscount(customDiscount === disc ? 0 : disc)}
                    className={`py-2 px-2 rounded-xl text-xs font-black border transition-all min-h-[38px] ${
                      customDiscount === disc 
                        ? "bg-amber-100 border-amber-400 text-amber-950 shadow-xs" 
                        : "bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100"
                    }`}
                  >
                    -${disc}
                  </button>
                ))}
              </div>
            </div>

            {/* Order Totals Breakdown */}
            <div className="space-y-1.5 pt-3 border-t border-stone-200 mb-4">
              <div className="flex justify-between text-xs text-stone-600 font-bold">
                <span>Subtotal ({totalItems} items):</span>
                <span>${cartSubtotal.toFixed(2)}</span>
              </div>
              {customDiscount > 0 && (
                <div className="flex justify-between text-xs text-amber-700 font-bold">
                  <span>Market Discount Applied:</span>
                  <span>-${customDiscount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-base sm:text-lg font-black text-stone-900 pt-1">
                <span>Total Due:</span>
                <span className="text-emerald-700">${cartTotal.toFixed(2)}</span>
              </div>
            </div>

            {/* Ring Up / Checkout Action Button */}
            <button 
              onClick={() => setIsCheckoutOpen(true)}
              disabled={cart.length === 0}
              className="w-full py-3.5 px-6 rounded-xl bg-stone-900 hover:bg-stone-800 active:scale-[0.99] text-white font-black text-sm shadow-md transition-all disabled:opacity-40 disabled:active:scale-100 disabled:cursor-not-allowed min-h-[48px] flex items-center justify-center gap-2"
            >
              <span>Review & Pay</span>
              <span>•</span>
              <span>${cartTotal.toFixed(2)}</span>
            </button>
          </div>

          {/* Pending Offline Sync Card */}
          {offlineQueue.length > 0 && (
            <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-stone-200 border-l-4 border-l-amber-500">
              <div className="flex items-center gap-2 mb-2">
                <History size={16} className="text-amber-600" />
                <h3 className="text-xs font-black text-stone-900 uppercase tracking-wider">Pending Offline Sync</h3>
              </div>
              {isOfflineMode ? (
                <p className="text-xs font-medium text-stone-500">
                  {offlineQueue.length} sales recorded offline. Will sync automatically once reconnected.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-28 overflow-y-auto">
                  {offlineQueue.map((q, idx) => (
                    <div key={idx} className="p-2 rounded-lg bg-stone-50 border border-stone-200 flex items-center justify-between text-xs">
                      <div className="truncate pr-2">
                        <span className="font-bold text-stone-900 truncate block">{q.bagName}</span>
                        <span className="text-[10px] text-stone-500">{new Date(q.timestamp).toLocaleTimeString()}</span>
                      </div>
                      <span className="font-black text-emerald-700 shrink-0">${q.amount}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* STICKY BOTTOM CHECKOUT BAR (Mobile phone view only, when on catalog tab and cart has items) */}
      {cart.length > 0 && mobileTab === "catalog" && (
        <div className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-stone-200 p-3 sm:p-4 shadow-lg md:hidden">
          <div className="flex items-center justify-between gap-3 max-w-lg mx-auto">
            <div>
              <div className="text-[10px] font-black text-stone-500 uppercase tracking-wider">
                Cart ({totalItems} items)
              </div>
              <div className="text-xl font-black text-stone-900 leading-tight">
                ${cartTotal.toFixed(2)}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileTab("cart")}
                className="px-4 py-3 rounded-xl bg-stone-100 hover:bg-stone-200 active:bg-stone-300 text-stone-800 font-bold text-xs min-h-[46px]"
              >
                View Cart
              </button>
              <button
                type="button"
                onClick={() => setIsCheckoutOpen(true)}
                className="px-5 py-3 rounded-xl bg-stone-900 hover:bg-stone-800 active:scale-95 text-white font-black text-xs sm:text-sm min-h-[46px] shadow-sm flex items-center gap-1.5"
              >
                <span>Pay Now</span>
                <span className="text-amber-400 font-extrabold">→</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cart Checkout Modal (Portaled directly to document.body to prevent clipping or header/footer nav overlap) */}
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
            className="bg-white text-stone-900 w-full sm:max-w-md max-h-[85vh] md:max-h-[88vh] flex flex-col rounded-2xl shadow-2xl border border-stone-200 animate-in fade-in zoom-in-95 my-auto overflow-hidden"
          >
            <div className="flex items-center justify-between p-4 sm:p-5 border-b border-stone-200 bg-white sticky top-0 z-10 rounded-t-2xl">
              <div>
                <h3 className="font-black text-base text-stone-900">Ring Up Market Sale</h3>
                <p className="text-xs text-stone-500 font-medium">Square POS Checkout Integration</p>
              </div>
              <button
                type="button"
                onClick={() => setIsCheckoutOpen(false)}
                className="w-9 h-9 min-w-[36px] min-h-[36px] rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-600 font-black text-sm flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1 overscroll-contain">
              {/* Cart Items List */}
              <div className="space-y-2.5 max-h-48 overflow-y-auto pr-1 bg-stone-50 p-3 rounded-xl border border-stone-200">
                {cart.map(c => (
                  <div key={c.item.id} className="flex justify-between items-center text-sm bg-white p-2.5 rounded-lg border border-stone-200/80">
                    <div className="flex-1 pr-2 truncate">
                      <div className="font-bold text-stone-900 truncate text-xs sm:text-sm">{c.item.name}</div>
                      <div className="text-[11px] text-stone-500">${c.item.retailPrice} each</div>
                    </div>
                    <div className="flex items-center gap-1.5 bg-stone-100 p-1 rounded-lg shrink-0">
                      <button 
                        type="button" 
                        onClick={() => updateCartQuantity(c.item.id, c.quantity - 1)} 
                        className="w-7 h-7 rounded bg-white hover:bg-stone-50 flex items-center justify-center font-bold text-stone-700 shadow-xs cursor-pointer"
                      >
                        −
                      </button>
                      <span className="font-black w-4 text-center text-xs">{c.quantity}</span>
                      <button 
                        type="button" 
                        onClick={() => updateCartQuantity(c.item.id, c.quantity + 1)} 
                        className="w-7 h-7 rounded bg-white hover:bg-stone-50 flex items-center justify-center font-bold text-stone-700 shadow-xs cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Subtotal and Discount Controls */}
              <div className="space-y-2 pt-2">
                <div className="flex justify-between text-xs text-stone-600 font-bold">
                  <span>Subtotal ({totalItems} items):</span>
                  <span>${cartSubtotal.toFixed(2)}</span>
                </div>
                
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-stone-700">Market Special / Discount ($)</label>
                    {customDiscount > 0 && (
                      <span className="text-xs text-amber-700 font-bold">-${customDiscount} applied</span>
                    )}
                  </div>
                  <input 
                    type="number" 
                    step="any" 
                    min="0" 
                    max={cartSubtotal}
                    value={customDiscount}
                    onChange={e => setCustomDiscount(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2.5 bg-stone-50 border border-stone-300 rounded-xl text-sm font-bold min-h-[44px]"
                  />
                </div>
              </div>
              
              {/* Optional Commission Deposit Toggle */}
              <label className="flex items-start gap-2.5 cursor-pointer p-3 rounded-xl bg-amber-50/60 border border-amber-200">
                <input 
                  type="checkbox" 
                  checked={isDeposit} 
                  onChange={e => setIsDeposit(e.target.checked)} 
                  className="mt-1 w-4 h-4 rounded text-amber-600 focus:ring-amber-500 cursor-pointer" 
                />
                <div>
                  <span className="text-xs font-bold text-stone-900 block">Take Deposit for Custom Commission Order</span>
                  <span className="text-[11px] text-stone-500 leading-tight block">
                    Collecting deposit now, remaining balance due at completion.
                  </span>
                </div>
              </label>

              {/* Total Due Callout */}
              <div className="p-3.5 bg-stone-100 rounded-xl flex items-center justify-between font-black text-stone-900">
                <span className="text-sm">Total To Charge:</span>
                <span className="text-xl text-emerald-800">
                  ${cartTotal.toFixed(2)}
                </span>
              </div>
            </div>

            {/* Modal Bottom Actions */}
            <div className="p-4 sm:p-5 border-t border-stone-200 bg-white rounded-b-2xl sticky bottom-0 z-20 shadow-xs">
              <button
                type="submit"
                disabled={isProcessing || cart.length === 0}
                className="w-full py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.99] text-stone-950 font-black text-sm cursor-pointer shadow-md transition-all disabled:opacity-50 min-h-[48px]"
              >
                {isProcessing ? "Connecting to Square..." : `Pay $${cartTotal.toFixed(2)} with Square`}
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}

      {/* Edit Bag Stock/Price Modal (Portaled directly to document.body) */}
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
            className="bg-white text-stone-900 w-full sm:max-w-sm rounded-2xl p-5 shadow-2xl border border-stone-200 space-y-4 animate-in fade-in zoom-in-95 my-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-stone-200">
              <h3 className="font-extrabold text-sm text-stone-900">Edit Inventory Item</h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="w-8 h-8 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-600 font-bold text-xs flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>
            
            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">Item Name</label>
                <input
                  type="text"
                  value={editingItem.name}
                  onChange={e => setEditingItem({ ...editingItem, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-300 rounded-xl text-sm font-bold min-h-[44px]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">Retail Price ($)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={editingItem.retailPrice}
                  onChange={e => setEditingItem({ ...editingItem, retailPrice: Number(e.target.value) || 0 })}
                  className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-300 rounded-xl text-sm font-bold min-h-[44px]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">Studio Stock Quantity</label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={editingItem.stock}
                  onChange={e => setEditingItem({ ...editingItem, stock: Number(e.target.value) || 0 })}
                  className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-300 rounded-xl text-sm font-bold min-h-[44px]"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-black text-sm cursor-pointer shadow-md transition-all mt-2 min-h-[48px]"
            >
              Save Changes
            </button>
          </form>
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

// Global initializer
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

