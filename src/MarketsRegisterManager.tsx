import React, { useState, useEffect, useCallback } from "react";
import ReactDOM from "react-dom/client";
import { Package, Trash2, Edit2, History } from "lucide-react";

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

export const MarketsRegisterManager: React.FC<{onExit?: () => void}> = ({onExit}) => {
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

  const cartSubtotal = cart.reduce((sum, c) => sum + (c.item.retailPrice * c.quantity), 0);
  const cartTotal = Math.max(0, cartSubtotal - customDiscount);
  const totalItems = cart.reduce((sum, c) => sum + c.quantity, 0);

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
      
      const parameters = {
        amount_money: {
          amount: Math.round(cartTotal * 100),
          currency_code: "USD"
        },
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

  const filteredInventory = inventory.filter(item => showOutOfStock || item.stock > 0);

  return (
    <div className="w-full max-w-6xl mx-auto flex flex-col md:flex-row gap-6 p-4 md:p-8 font-sans">
      {/* Left Column: Register Core */}
      <div className="flex-1 flex flex-col gap-6">
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-stone-200">
          <div className="flex justify-between items-start mb-6">
            <div>
              <div className="flex items-center gap-3">
    {onExit && (
      <button onClick={onExit} className="w-8 h-8 flex items-center justify-center rounded-lg bg-stone-100 hover:bg-stone-200 transition-colors">
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6"/></svg>
      </button>
    )}
    <h2 className="text-xl font-black text-stone-900 tracking-tight">Studio Point of Sale</h2>
  </div>
              <div className="flex items-center gap-3 mt-1">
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
                    className="bg-transparent border-b border-stone-300 text-stone-900 font-bold text-sm focus:outline-none focus:border-stone-900 transition-colors w-40 cursor-pointer"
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
                    className="bg-transparent border-b border-stone-300 text-stone-500 font-bold text-sm focus:outline-none focus:border-stone-900 transition-colors w-40"
                  />
                )}
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-widest ${isOfflineMode ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}`}>
                  {isOfflineMode ? 'Offline Mode' : 'Connected'}
                </span>
              </div>
            </div>
            {cart.length > 0 && (
              <button
                onClick={() => setCart([])}
                className="text-stone-400 hover:text-rose-500 transition-colors"
                title="Clear Cart"
              >
                <Trash2 size={20} />
              </button>
            )}
          </div>

          {/* Current Cart */}
          <div className="bg-stone-50 rounded-xl border border-stone-200 min-h-[160px] p-4 flex flex-col">
            {cart.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-stone-400 space-y-2">
                <Package size={32} className="opacity-20" />
                <p className="text-sm font-bold">Cart is empty</p>
              </div>
            ) : (
              <div className="flex-1 space-y-3">
                {cart.map(c => (
                  <div key={c.item.id} className="flex items-center justify-between bg-white p-3 rounded-lg border border-stone-200 shadow-xs">
                    <div className="flex-1 pr-4 truncate">
                      <div className="font-bold text-stone-900 truncate text-sm">{c.item.name}</div>
                      <div className="text-xs text-stone-500">${c.item.retailPrice}</div>
                    </div>
                    <div className="flex items-center gap-3 bg-stone-50 p-1 rounded-md">
                      <button onClick={() => updateCartQuantity(c.item.id, c.quantity - 1)} className="w-7 h-7 flex items-center justify-center bg-white rounded shadow-xs font-bold hover:bg-stone-100 text-stone-600 transition-colors">−</button>
                      <span className="font-bold text-sm w-4 text-center">{c.quantity}</span>
                      <button onClick={() => updateCartQuantity(c.item.id, c.quantity + 1)} className="w-7 h-7 flex items-center justify-center bg-white rounded shadow-xs font-bold hover:bg-stone-100 text-stone-600 transition-colors">+</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            
            <div className="mt-4 pt-4 border-t border-stone-200 flex items-end justify-between">
              <div>
                <div className="text-[10px] font-bold text-stone-500 uppercase tracking-wider mb-1">Total Due</div>
                <div className="text-2xl font-black text-stone-900">${cartTotal.toFixed(2)}</div>
              </div>
              <button 
                onClick={() => setIsCheckoutOpen(true)}
                disabled={cart.length === 0}
                className="px-6 py-3 rounded-xl bg-stone-900 text-white font-black text-sm shadow-md transition-all active:scale-[0.98] hover:bg-stone-800 disabled:opacity-50 disabled:active:scale-100 disabled:cursor-not-allowed"
              >
                Checkout ({totalItems})
              </button>
            </div>
          </div>
        </div>

        {/* Quick Add Custom Bag (For un-inventoried items) */}
        <div className="bg-white rounded-2xl p-5 shadow-sm border border-stone-200">
          <h3 className="text-xs font-extrabold text-stone-500 uppercase tracking-wider mb-4">Quick Add Custom Item</h3>
          <form className="flex gap-3" onSubmit={(e) => {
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
            }
          }}>
            <input type="text" name="itemName" placeholder="Item Name (e.g. Custom Keychain)" required className="flex-1 bg-stone-50 border border-stone-200 rounded-xl px-4 py-2.5 text-sm font-bold text-stone-700 outline-none focus:border-stone-400 placeholder:font-medium" />
            <div className="relative w-28 shrink-0">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 text-sm font-bold">$</span>
              <input type="number" name="itemPrice" min="0" step="any" placeholder="0.00" required className="w-full bg-stone-50 border border-stone-200 rounded-xl pl-7 pr-3 py-2.5 text-sm font-bold text-stone-700 outline-none focus:border-stone-400 placeholder:font-medium" />
            </div>
            <button type="submit" className="bg-stone-200 hover:bg-stone-300 text-stone-700 font-black px-4 rounded-xl transition-colors shrink-0">+</button>
          </form>
        </div>
      </div>

      {/* Right Column: Inventory Quick Tap */}
      <div className="flex-1 md:max-w-md flex flex-col gap-6">
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-stone-200 flex-1 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xs font-extrabold text-stone-500 uppercase tracking-wider">Ready-Made Inventory Tap</h3>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-stone-500">
                <input 
                  type="checkbox" 
                  checked={showOutOfStock}
                  onChange={(e) => setShowOutOfStock(e.target.checked)}
                  className="rounded border-stone-300 text-stone-900 focus:ring-stone-900"
                />
                Show Out of Stock
              </label>
              <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-md">{filteredInventory.length} Items</span>
            </div>
          </div>
          
          <div className="flex-1 overflow-y-auto pr-2 space-y-2 -mr-2 max-h-[60vh]">
            {filteredInventory.length === 0 ? (
               <div className="p-8 text-center text-stone-400 text-sm font-bold italic">
                 No ready-made bags currently {showOutOfStock ? "available" : "in stock"}.
               </div>
            ) : (
              filteredInventory.map(item => (
                <div key={item.id} className="group relative flex items-center justify-between p-3 rounded-xl border border-stone-100 bg-stone-50 hover:border-amber-200 hover:bg-amber-50/30 transition-all">
                  <div className="flex-1 min-w-0 pr-4 cursor-pointer flex items-center gap-3" onClick={() => addToCart(item)}>
                    {item.imageUrl ? (
                      <img src={item.imageUrl} alt={item.name} className="w-10 h-10 object-cover rounded-lg bg-stone-200 shrink-0 border border-stone-200/50" />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-stone-200 flex items-center justify-center shrink-0 border border-stone-200/50">
                        <Package size={20} className="text-stone-400" />
                      </div>
                    )}
                    <div className="truncate">
                      <div className="font-bold text-stone-900 text-sm truncate">{item.name}</div>
                      <div className="text-xs text-stone-500 font-medium">${item.retailPrice} • {item.stock} in stock</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button 
                      onClick={() => setEditingItem(item)}
                      className="w-8 h-8 rounded-lg bg-white border border-stone-200 flex items-center justify-center text-stone-400 hover:text-stone-900 hover:border-stone-400 transition-colors shadow-xs"
                      title="Edit Stock/Price"
                    >
                      <Edit2 size={14} />
                    </button>
                    <button 
                      onClick={() => addToCart(item)}
                      className="px-3 py-1.5 rounded-lg bg-stone-900 text-white font-bold text-xs shadow-xs hover:bg-stone-800 transition-colors"
                    >
                      Add
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Offline Sync Status */}
        {offlineQueue.length > 0 && (
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-stone-200 border-l-4 border-l-amber-500">
            <div className="flex items-center gap-3 mb-3">
              <History size={18} className="text-amber-500" />
              <h3 className="text-xs font-extrabold text-stone-900 uppercase tracking-wider">Pending Offline Sync</h3>
            </div>
            {isOfflineMode ? (
              <p className="text-xs font-medium text-stone-500">
                You have {offlineQueue.length} sales waiting to sync. They will automatically upload when connectivity is restored.
              </p>
            ) : (
              <div className="space-y-2 max-h-32 overflow-y-auto">
                {offlineQueue.map((q, idx) => (
                  <div key={idx} className="p-3 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-bold text-stone-900">{q.bagName}</div>
                      <div className="text-[11px] text-stone-500">{new Date(q.timestamp).toLocaleTimeString()} • {q.tenderType}</div>
                    </div>
                    <div className="font-extrabold text-emerald-700">${q.amount}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Cart Checkout Modal */}
      {isCheckoutOpen && (
        <div className="fixed inset-0 z-[999999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <form 
            onSubmit={handleRingUp}
            className="bg-white text-stone-900 w-full max-w-sm max-h-[90vh] overflow-y-auto rounded-2xl p-5 shadow-2xl border border-stone-200 space-y-4 animate-in zoom-in-95"
          >
            <div className="flex items-center justify-between pb-2 border-b border-stone-200 sticky top-0 bg-white z-10">
              <h3 className="font-extrabold text-sm text-stone-900">Ring Up Market Sale</h3>
              <button
                type="button"
                onClick={() => setIsCheckoutOpen(false)}
                className="w-7 h-7 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-600 font-bold text-xs"
              >
                ✕
              </button>
            </div>

            {/* Cart Items List */}
            <div className="space-y-3 max-h-48 overflow-y-auto pr-2">
              {cart.map(c => (
                <div key={c.item.id} className="flex justify-between items-start text-sm">
                  <div className="flex-1">
                    <div className="font-bold text-stone-900">{c.item.name}</div>
                    <div className="text-xs text-stone-500">${c.item.retailPrice} each</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => updateCartQuantity(c.item.id, c.quantity - 1)} className="w-6 h-6 rounded bg-stone-100 hover:bg-stone-200 flex items-center justify-center font-bold text-stone-600">−</button>
                    <span className="font-bold w-4 text-center text-xs">{c.quantity}</span>
                    <button type="button" onClick={() => updateCartQuantity(c.item.id, c.quantity + 1)} className="w-6 h-6 rounded bg-stone-100 hover:bg-stone-200 flex items-center justify-center font-bold text-stone-600">+</button>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-stone-200">
              <div className="flex justify-between text-xs text-stone-600 font-bold mb-1">
                <span>Subtotal ({totalItems} items):</span>
                <span>${cartSubtotal.toFixed(2)}</span>
              </div>
            </div>
            
            {/* Custom Discount */}
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Market Special / Discount ($)</label>
              <input type="number" step="any" min="0" max={cartSubtotal}
                value={customDiscount}
                onChange={e => setCustomDiscount(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-300 rounded-lg text-xs"
              />
            </div>
            
            <label className="flex items-start gap-2 cursor-pointer mt-3">
              <input type="checkbox" checked={isDeposit} onChange={e => setIsDeposit(e.target.checked)} className="mt-0.5 rounded text-amber-600 focus:ring-amber-500 cursor-pointer" />
              <div>
                <span className="text-xs font-bold text-stone-900 block">Take Deposit for Custom Commission Order</span>
                <span className="text-[11px] text-stone-500">Collecting deposit now, remaining balance due at completion.</span>
              </div>
            </label>

            <div className="space-y-2 mt-3">
              <input type="text" value={customerName} onChange={e => setCustomerName(e.target.value)} placeholder="Customer Name (optional)" className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-bold text-stone-900 placeholder:text-stone-400" />
              <input type="email" value={customerEmail} onChange={e => setCustomerEmail(e.target.value)} placeholder="Receipt Email (optional)" className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-bold text-stone-900 placeholder:text-stone-400" />
            </div>

            {/* Payment Tender Removed - Strict Square POS */}

            <div className="pt-2 border-t border-stone-200 flex items-center justify-between font-black text-stone-900">
              <span>Total Charged:</span>
              <span className="text-lg text-emerald-700">
                ${cartTotal.toFixed(2)}
              </span>
            </div>

            <button
              type="submit"
              disabled={isProcessing || cart.length === 0}
              className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-xs cursor-pointer shadow-sm transition-all disabled:opacity-50"
            >
              {isProcessing ? "Processing Square Auth..." : "Pay with Square"}
            </button>
          </form>
        </div>
      )}

      {/* Edit Bag Stock/Price Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-[999999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <form 
            onSubmit={handleSaveEdit}
            className="bg-white text-stone-900 w-full max-w-sm rounded-2xl p-5 shadow-2xl border border-stone-200 space-y-4 animate-in zoom-in-95"
          >
            <div className="flex items-center justify-between pb-2 border-b border-stone-200">
              <h3 className="font-extrabold text-sm text-stone-900">Edit Inventory</h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="w-7 h-7 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-600 font-bold text-xs"
              >
                ✕
              </button>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">Item Name</label>
                <input
                  type="text"
                  value={editingItem.name}
                  onChange={e => setEditingItem({ ...editingItem, name: e.target.value })}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-300 rounded-lg text-xs font-bold"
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
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-300 rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">Studio Stock Quantity</label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={editingItem.stock}
                  onChange={e => setEditingItem({ ...editingItem, stock: e.target.value })}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-300 rounded-lg text-xs"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs cursor-pointer shadow-sm transition-all mt-2"
            >
              Save Changes
            </button>
          </form>
        </div>
      )}
    </div>
  );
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
  let el: HTMLElement | null = null;
  if (typeof containerOrId === "string") {
    el = document.getElementById(containerOrId);
  } else if (containerOrId instanceof HTMLElement) {
    el = containerOrId;
  }
  if (!el) {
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
  target._reactRoot.render(React.createElement(MarketsRegisterManager, props));
};
window.renderMarketsRegisterManager = window.renderMarketsRegister;
window.MarketsRegisterManager = MarketsRegisterManager;

