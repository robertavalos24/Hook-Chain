import * as React from 'react';
import { useState, useEffect, useMemo } from "react";
import * as ReactDOM from "react-dom/client";

export interface MarketItem {
  id: string;
  name: string;
  category?: string;
  retailPrice: number;
  stock: number;
  imageUrl?: string;
  packedInTrunk?: boolean;
}

export interface MarketRegisterProps {
  marketId?: string;
  marketName?: string;
  onSaleComplete?: (sale: any) => void;
}

export const MarketsRegisterManager: React.FC<MarketRegisterProps> = ({
  marketId = "current-market",
  marketName = "Artisan Pop-Up Market",
  onSaleComplete
}) => {
  const [readyMadeBags, setReadyMadeBags] = useState<MarketItem[]>([]);
  const [offlineQueue, setOfflineQueue] = useState<any[]>([]);
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== "undefined" ? navigator.onLine : true);
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [selectedItemForSale, setSelectedItemForSale] = useState<MarketItem | null>(null);
  const [tenderType, setTenderType] = useState<"CARD" | "CASH" | "VENMO" | "ZELLE">("CARD");
  const [customDiscount, setCustomDiscount] = useState<number>(0);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<"register" | "pack_in" | "offline_queue">("register");
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  // Load real ready-made inventory from materials / database
  const refreshInventory = () => {
    try {
      const materialsRaw = localStorage.getItem("hc_materials");
      const allMaterials = materialsRaw ? JSON.parse(materialsRaw) : [];
      let readyMadeItems = allMaterials.filter((m: any) => 
        m.category === "Ready-Made Items" || 
        m.unit === "bags" || 
        (m.retailType && ["bag", "ready-made"].includes(m.retailType))
      );

      // Fallback/merge with legacy hc_ready_made_inventory if any existed
      const legacyRaw = localStorage.getItem("hc_ready_made_inventory");
      if (legacyRaw) {
        try {
          const legacyItems = JSON.parse(legacyRaw);
          if (Array.isArray(legacyItems) && legacyItems.length > 0) {
            if (readyMadeItems.length === 0) {
              readyMadeItems = legacyItems;
            } else {
              // Merge packedInTrunk or custom overrides from legacy
              const legacyMap = new Map(legacyItems.map((item: any) => [item.id, item]));
              readyMadeItems = readyMadeItems.map((item: any) => {
                const leg = legacyMap.get(item.id);
                return leg ? { ...item, packedInTrunk: leg.packedInTrunk ?? item.packedInTrunk } : item;
              });
            }
          }
        } catch {}
      }

      const bags: MarketItem[] = readyMadeItems.map((m: any) => ({
          id: m.id,
          name: m.name,
          category: m.category || "Ready-Made Bag",
          retailPrice: Number(m.unitCost || m.retailPrice || 120),
          stock: Number(m.stock !== undefined ? m.stock : 1),
          imageUrl: m.imageUrl || "",
          packedInTrunk: m.packedInTrunk !== false
        }));

      // If empty in storage, check window.__appContext
      if (bags.length === 0 && (window as any).__appContext?.materials) {
        const appBags = (window as any).__appContext.materials
          .filter((m: any) => m.category === "Ready-Made Items" || m.unit === "bags")
          .map((m: any) => ({
            id: m.id,
            name: m.name,
            retailPrice: Number(m.unitCost || 120),
            stock: Number(m.stock || 1),
            imageUrl: m.imageUrl || "",
            packedInTrunk: true
          }));
        setReadyMadeBags(appBags);
      } else {
        setReadyMadeBags(bags);
      }

      // Load offline queue
      const q = JSON.parse(localStorage.getItem("hc_pos_offline_queue") || "[]");
      setOfflineQueue(q);
    } catch (err) {
      console.warn("Could not load market inventory:", err);
    }
  };

  useEffect(() => {
    refreshInventory();

    const handleMaterialsUpdate = () => {
      refreshInventory();
    };
    window.addEventListener("hc_materials_updated", handleMaterialsUpdate);
    window.addEventListener("storage", handleMaterialsUpdate);

    const handleOnline = () => {
      setIsOnline(true);
      showToast("Online connection restored. Syncing offline queue...");
      syncOfflineQueue();
    };
    const handleOffline = () => {
      setIsOnline(false);
      showToast("⚠️ Device is offline. Sales will be queued safely on this device.");
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("hc_materials_updated", handleMaterialsUpdate);
      window.removeEventListener("storage", handleMaterialsUpdate);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Filter items packed into trunk
  const registerItems = useMemo(() => {
    return readyMadeBags.filter(b => {
      const matchesSearch = b.name.toLowerCase().includes(searchTerm.toLowerCase());
      const inStock = b.stock > 0;
      const isPacked = b.packedInTrunk !== false;
      return matchesSearch && inStock && isPacked;
    });
  }, [readyMadeBags, searchTerm]);

  // Toggle Trunk Pack-In Checklist
  const togglePackIn = (id: string) => {
    const updated = readyMadeBags.map(b => {
      if (b.id === id) {
        return { ...b, packedInTrunk: !b.packedInTrunk };
      }
      return b;
    });
    setReadyMadeBags(updated);

    // Save to localStorage (both hc_materials and hc_ready_made_inventory for backwards compatibility)
    try {
      const materialsRaw = localStorage.getItem("hc_materials");
      if (materialsRaw) {
        const materials = JSON.parse(materialsRaw);
        const updatedMaterials = materials.map((m: any) => {
          if (m.id === id) {
            return { ...m, packedInTrunk: !m.packedInTrunk };
          }
          return m;
        });
        localStorage.setItem("hc_materials", JSON.stringify(updatedMaterials));
      }
      const storedMaterials = JSON.parse(localStorage.getItem("hc_ready_made_inventory") || "[]");
      const matUpdated = storedMaterials.map((m: any) => {
        if (m.id === id) {
          return { ...m, packedInTrunk: !m.packedInTrunk };
        }
        return m;
      });
      localStorage.setItem("hc_ready_made_inventory", JSON.stringify(matUpdated));
    } catch {}
  };

  // Instant Inventory Deduction & Ring Up
  const handleRingUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItemForSale) return;

    setIsProcessing(true);
    const finalAmount = Math.max(0, selectedItemForSale.retailPrice - customDiscount);

    const saleRecord = {
      id: `pos_sale_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      marketId,
      marketName,
      bagId: selectedItemForSale.id,
      bagName: selectedItemForSale.name,
      amount: finalAmount,
      discount: customDiscount,
      tenderType,
      timestamp: new Date().toISOString(),
      offline: !navigator.onLine
    };

    // 1. Instant local inventory deduction
    const updatedBags = readyMadeBags.map(b => {
      if (b.id === selectedItemForSale.id) {
        return { ...b, stock: Math.max(0, b.stock - 1) };
      }
      return b;
    });
    setReadyMadeBags(updatedBags);

    // Update localStorage materials so online shoppers cannot buy it
    try {
      const materialsRaw = localStorage.getItem("hc_materials");
      if (materialsRaw) {
        const materials = JSON.parse(materialsRaw);
        const updatedMaterials = materials.map((m: any) => {
          if (m.id === selectedItemForSale.id) {
            return { ...m, stock: Math.max(0, (m.stock !== undefined ? m.stock : 1) - 1) };
          }
          return m;
        });
        localStorage.setItem("hc_materials", JSON.stringify(updatedMaterials));
        window.dispatchEvent(new CustomEvent("hc_materials_updated", { detail: updatedMaterials }));
      }
      const storedMaterials = JSON.parse(localStorage.getItem("hc_ready_made_inventory") || "[]");
      const matUpdated = storedMaterials.map((m: any) => {
        if (m.id === selectedItemForSale.id) {
          return { ...m, stock: Math.max(0, (m.stock || 1) - 1) };
        }
        return m;
      });
      localStorage.setItem("hc_ready_made_inventory", JSON.stringify(matUpdated));
      window.dispatchEvent(new Event("storage"));
    } catch {}

    // 2. Online vs Offline Queue Handling
    if (navigator.onLine) {
      try {
        await fetch("/api/square/simulate-sale", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            bagName: selectedItemForSale.name,
            amount: finalAmount,
            marketId,
            marketName,
            tenderType,
            note: `Market POS Sale at ${marketName} (${tenderType})`
          })
        });
        showToast(`✓ Sold "${selectedItemForSale.name}" for $${finalAmount}. Stock deducted!`);
      } catch (err) {
        // Fallback to queue if network error
        queueSaleLocally(saleRecord);
      }
    } else {
      queueSaleLocally(saleRecord);
    }

    if (onSaleComplete) onSaleComplete(saleRecord);
    setSelectedItemForSale(null);
    setCustomDiscount(0);
    setIsProcessing(false);
  };

  const queueSaleLocally = (sale: any) => {
    const q = [...offlineQueue, sale];
    setOfflineQueue(q);
    localStorage.setItem("hc_pos_offline_queue", JSON.stringify(q));
    showToast(`📦 Offline: Saved to offline queue (${q.length} pending). Will sync automatically.`);
  };

  // Sync Offline Queue
  const syncOfflineQueue = async () => {
    if (offlineQueue.length === 0) return;
    try {
      const res = await fetch("/api/pos/offline-sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sales: offlineQueue })
      });
      const data = await res.json();
      if (data.success) {
        setOfflineQueue([]);
        localStorage.removeItem("hc_pos_offline_queue");
        showToast(`✓ Successfully synced ${data.syncedCount || offlineQueue.length} offline market sales!`);
      }
    } catch (err: any) {
      showToast("Could not sync queue: " + err.message);
    }
  };

  return (
    <div 
      className="bg-white text-stone-900 rounded-2xl border border-stone-200 shadow-sm overflow-hidden flex flex-col h-full"
      style={{ fontFamily: "-apple-system, BlinkMacSystemFont, 'Plus Jakarta Sans', Roboto, sans-serif" }}
    >
      {/* Toast */}
      {toastMsg && (
        <div className="fixed top-4 right-4 z-[999999] bg-stone-900 text-white px-4 py-2.5 rounded-xl shadow-2xl text-xs font-bold border border-stone-700 animate-in fade-in">
          {toastMsg}
        </div>
      )}

      {/* Header */}
      <div className="bg-stone-950 text-white p-4 flex items-center justify-between border-b border-stone-800 shrink-0">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-xs font-bold text-amber-400 uppercase tracking-widest">{marketName}</span>
          </div>
          <h2 className="text-base font-extrabold text-white mt-0.5">Live Market POS & Register</h2>
        </div>

        <div className="flex items-center gap-2">
          {/* Online/Offline Badge */}
          <div className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold flex items-center gap-1.5 ${
            isOnline ? "bg-emerald-950 text-emerald-300 border border-emerald-700" : "bg-rose-950 text-rose-300 border border-rose-700"
          }`}>
            <span>{isOnline ? "📶 Online" : "⚠️ Offline"}</span>
          </div>

          {offlineQueue.length > 0 && (
            <button
              type="button"
              onClick={syncOfflineQueue}
              className="px-3 py-1 rounded-full bg-amber-500 hover:bg-amber-400 text-stone-950 text-[11px] font-black cursor-pointer transition-all shadow-xs"
            >
              Sync Queue ({offlineQueue.length})
            </button>
          )}
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="bg-stone-100 border-b border-stone-200 px-4 py-2 flex items-center gap-2 text-xs font-bold shrink-0">
        <button
          type="button"
          onClick={() => setActiveTab("register")}
          className={`px-3 py-1.5 rounded-lg cursor-pointer transition-all ${
            activeTab === "register" ? "bg-white text-stone-950 shadow-xs" : "text-stone-600 hover:text-stone-900"
          }`}
        >
          💳 Register Ring-Up ({registerItems.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("pack_in")}
          className={`px-3 py-1.5 rounded-lg cursor-pointer transition-all ${
            activeTab === "pack_in" ? "bg-white text-stone-950 shadow-xs" : "text-stone-600 hover:text-stone-900"
          }`}
        >
          🎒 Trunk Pack-In Checklist ({readyMadeBags.filter(b => b.packedInTrunk !== false).length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("offline_queue")}
          className={`px-3 py-1.5 rounded-lg cursor-pointer transition-all ${
            activeTab === "offline_queue" ? "bg-white text-stone-950 shadow-xs" : "text-stone-600 hover:text-stone-900"
          }`}
        >
          📦 Offline Sync Queue ({offlineQueue.length})
        </button>
      </div>

      {/* Body Content */}
      <div className="p-4 overflow-y-auto flex-1 space-y-4">
        {/* TAB 1: Register Ring-Up */}
        {activeTab === "register" && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder="🔍 Search packed bags by name..."
                className="flex-1 px-3 py-2 bg-stone-50 border border-stone-300 rounded-lg text-xs"
              />
            </div>

            {registerItems.length === 0 ? (
              <div className="text-center py-10 text-stone-500 text-xs">
                <div className="text-3xl mb-2">🛍️</div>
                <div className="font-bold text-stone-700">No ready-made bags currently in your register.</div>
                <p className="mt-1">
                  Use the <strong>Trunk Pack-In Checklist</strong> tab to select which bags you packed for this market event.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {registerItems.map(item => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedItemForSale(item)}
                    className="p-3 rounded-xl border border-stone-200 hover:border-amber-500 bg-white hover:bg-amber-50/30 text-left transition-all cursor-pointer flex flex-col justify-between group shadow-2xs"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-bold text-xs text-stone-900 group-hover:text-amber-900 line-clamp-2">
                          {item.name}
                        </span>
                        <span className="font-black text-xs text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md shrink-0">
                          ${item.retailPrice}
                        </span>
                      </div>
                      <div className="text-[11px] text-stone-500 mt-1">
                        In Trunk: <span className="font-bold text-stone-700">{item.stock} available</span>
                      </div>
                    </div>
                    <div className="mt-3 text-[11px] font-black text-amber-700 flex items-center justify-between">
                      <span>Ring Up Sale →</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: Trunk Pack-In Checklist */}
        {activeTab === "pack_in" && (
          <div className="space-y-3">
            <div className="text-xs text-stone-600">
              Check off which ready-made bags from your studio inventory you have physically packed into your market trunk.
              Only checked bags will appear on your live POS register.
            </div>

            <div className="divide-y divide-stone-100 border border-stone-200 rounded-xl overflow-hidden bg-white">
              {readyMadeBags.map(bag => (
                <div 
                  key={bag.id}
                  className="p-3 flex items-center justify-between hover:bg-stone-50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={bag.packedInTrunk !== false}
                      onChange={() => togglePackIn(bag.id)}
                      className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 cursor-pointer"
                    />
                    <div>
                      <div className="font-bold text-xs text-stone-900">{bag.name}</div>
                      <div className="text-[11px] text-stone-500">
                        Price: ${bag.retailPrice} • Studio Stock: {bag.stock}
                      </div>
                    </div>
                  </div>

                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                    bag.packedInTrunk !== false ? "bg-emerald-50 text-emerald-800" : "bg-stone-100 text-stone-500"
                  }`}>
                    {bag.packedInTrunk !== false ? "✓ In Trunk" : "Left in Studio"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: Offline Queue */}
        {activeTab === "offline_queue" && (
          <div className="space-y-3">
            <div className="text-xs text-stone-600">
              Sales made while your phone or tablet is offline are queued locally. They will sync automatically when Wi-Fi or LTE connection is detected.
            </div>

            {offlineQueue.length === 0 ? (
              <div className="text-center py-8 text-stone-400 text-xs">
                All sales are fully synced with the cloud. Offline queue is empty.
              </div>
            ) : (
              <div className="space-y-2">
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

      {/* Ring Up Checkout Modal */}
      {selectedItemForSale && (
        <div className="fixed inset-0 z-[999999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <form 
            onSubmit={handleRingUp}
            className="bg-white text-stone-900 w-full max-w-sm rounded-2xl p-5 shadow-2xl border border-stone-200 space-y-4 animate-in zoom-in-95"
          >
            <div className="flex items-center justify-between pb-2 border-b border-stone-200">
              <h3 className="font-extrabold text-sm text-stone-900">Ring Up Market Sale</h3>
              <button
                type="button"
                onClick={() => setSelectedItemForSale(null)}
                className="w-7 h-7 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-600 font-bold text-xs"
              >
                ✕
              </button>
            </div>

            <div className="space-y-1">
              <div className="font-black text-stone-900 text-sm">{selectedItemForSale.name}</div>
              <div className="text-xs text-stone-500">Retail Base Price: ${selectedItemForSale.retailPrice}</div>
            </div>

            {/* Custom Discount */}
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Market Special / Discount ($)</label>
              <input
                type="number"
                min="0"
                max={selectedItemForSale.retailPrice}
                value={customDiscount}
                onChange={e => setCustomDiscount(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-300 rounded-lg text-xs"
              />
            </div>

            {/* Payment Tender */}
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Payment Method</label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: "CARD", label: "💳 Card / Square" },
                  { id: "CASH", label: "💵 Cash" },
                  { id: "VENMO", label: "📱 Venmo" },
                  { id: "ZELLE", label: "⚡ Zelle" }
                ].map(t => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTenderType(t.id as any)}
                    className={`py-2 px-3 rounded-lg border text-xs font-bold transition-all ${
                      tenderType === t.id
                        ? "border-amber-500 bg-amber-50 text-amber-900 ring-1 ring-amber-500"
                        : "border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-stone-200 flex items-center justify-between font-black text-stone-900">
              <span>Total Charged:</span>
              <span className="text-lg text-emerald-700">
                ${Math.max(0, selectedItemForSale.retailPrice - customDiscount)}
              </span>
            </div>

            <button
              type="submit"
              disabled={isProcessing}
              className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-xs cursor-pointer shadow-sm transition-all"
            >
              {isProcessing ? "Processing Sale..." : "Complete Sale & Deduct Stock"}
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
