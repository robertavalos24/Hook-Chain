import * as React from 'react';
import { useState, useEffect } from "react";
import * as ReactDOM from "react-dom/client";

export interface StagingBarProps {
  isLiveDomain?: boolean;
}

export const StagingAndAdminBar: React.FC<StagingBarProps> = () => {
  const [isLiveDomain, setIsLiveDomain] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      return window.location.hostname.includes("hookandchain.co");
    }
    return false;
  });

  const [activeEnv, setActiveEnv] = useState<"live" | "test">("test");
  const [isCustomerPreview, setIsCustomerPreview] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showScheduleModal, setShowScheduleModal] = useState<boolean>(false);
  const [scheduledDateTime, setScheduledDateTime] = useState<string>("");
  const [scheduledBagName, setScheduledBagName] = useState<string>("The Chelsea Oval Tote");

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Sync environment status with backend
  useEffect(() => {
    const fetchEnvStatus = async () => {
      try {
        const res = await fetch("/api/environment/status");
        if (res.ok) {
          const data = await res.json();
          if (data.isLiveDomain) {
            setIsLiveDomain(true);
            setActiveEnv("live");
          } else {
            setActiveEnv(data.activeEnvironment || "test");
          }
        }
      } catch (err) {
        console.warn("Could not check /api/environment/status:", err);
      }
    };
    fetchEnvStatus();
  }, []);

  // Module 3: Secret Admin Entry Mechanisms & Hide Public Lock
  useEffect(() => {
    if (typeof window === "undefined") return;

    // A. Hide any customer-facing lock button in public nav
    const hideLockButtons = () => {
      const lockBtns = document.querySelectorAll(
        "button[title*='Admin'], button[aria-label*='Admin'], .admin-lock-btn, button:has(svg.lucide-lock)"
      );
      lockBtns.forEach(el => {
        // If it is in the public header or drawer, hide it
        if (!el.closest("#hc-admin-workspace") && !el.closest(".admin-portal")) {
          (el as HTMLElement).style.display = "none";
        }
      });
    };
    hideLockButtons();
    const interval = setInterval(hideLockButtons, 2000);

    // B. Primary: 3-Click Logo Trigger
    let logoClicks = 0;
    let logoTimer: any = null;
    const handleDocumentClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target) return;
      const logoEl = target.closest("header img, .hc-logo, [data-logo], a[href='#custom'], a[href='#'], h1");
      if (logoEl) {
        logoClicks++;
        clearTimeout(logoTimer);
        logoTimer = setTimeout(() => {
          logoClicks = 0;
        }, 1200);

        if (logoClicks >= 3) {
          logoClicks = 0;
          if ((window as any).__triggerAdminLogin) {
            (window as any).__triggerAdminLogin();
          } else {
            window.location.hash = "#admin";
          }
        }
      }
    };

    // C. Secondary: Footer Long-Press (2 seconds)
    let footerPressTimer: any = null;
    const handleFooterDown = (e: Event) => {
      const target = e.target as HTMLElement;
      if (!target) return;
      const isFooter = target.closest("footer");
      const text = target.innerText || target.textContent || "";
      if (isFooter && (text.includes("Hook & Chain") || text.includes("©"))) {
        footerPressTimer = setTimeout(() => {
          if ((window as any).__triggerAdminLogin) {
            (window as any).__triggerAdminLogin();
          } else {
            window.location.hash = "#admin";
          }
        }, 2000);
      }
    };
    const handleFooterUp = () => {
      clearTimeout(footerPressTimer);
    };

    // D. Direct URL Hash & Search Query Listener (#admin, #studio, #pos, #register, ?mode=pos, ?mode=register)
    const handleHashCheck = () => {
      const hash = window.location.hash.toLowerCase();
      const params = new URLSearchParams(window.location.search);
      const mode = params.get("mode")?.toLowerCase();

      if (hash === "#pos" || hash === "#register" || mode === "pos" || mode === "register") {
        if (window.renderMarketsRegister) {
          window.renderMarketsRegister();
        } else if ((window as any).__triggerAdminLogin) {
          (window as any).__triggerAdminLogin();
        }
      } else if (hash === "#admin" || hash === "#studio") {
        if ((window as any).__triggerAdminLogin) {
          (window as any).__triggerAdminLogin();
        }
      }
    };

    document.addEventListener("click", handleDocumentClick);
    document.addEventListener("mousedown", handleFooterDown);
    document.addEventListener("mouseup", handleFooterUp);
    document.addEventListener("touchstart", handleFooterDown);
    document.addEventListener("touchend", handleFooterUp);
    window.addEventListener("hashchange", handleHashCheck);

    handleHashCheck();

    return () => {
      clearInterval(interval);
      document.removeEventListener("click", handleDocumentClick);
      document.removeEventListener("mousedown", handleFooterDown);
      document.removeEventListener("mouseup", handleFooterUp);
      document.removeEventListener("touchstart", handleFooterDown);
      document.removeEventListener("touchend", handleFooterUp);
      window.removeEventListener("hashchange", handleHashCheck);
    };
  }, []);

  // Staging Enhancement #1: Clear Sandbox
  const handleClearSandbox = async () => {
    if (!confirm("Wipe all dummy test orders and simulated POS tickets from AI Studio sandbox? Real data is untouched.")) {
      return;
    }
    try {
      const res = await fetch("/api/db/clear-sandbox", { method: "POST" });
      const data = await res.json();
      if (data.success) {
        // Clear local storage test orders as well
        try {
          const orders = JSON.parse(localStorage.getItem("hc_orders") || "[]");
          const cleaned = orders.filter((o: any) => !o.isSandboxTest && !o.isTest && !o.id?.startsWith("sim_") && !o.id?.startsWith("test_"));
          localStorage.setItem("hc_orders", JSON.stringify(cleaned));
        } catch {}

        showToast(`✓ Sandbox Cleared: Removed ${data.clearedTestOrders || 0} test orders.`);
      } else {
        showToast("Error clearing sandbox: " + (data.error || "Unknown"));
      }
    } catch (err: any) {
      showToast("Error: " + err.message);
    }
  };

  // Staging Enhancement #6: Automated Snapshot Backups
  const handleCreateSnapshot = async () => {
    try {
      const res = await fetch("/api/db/backup", { method: "POST" });
      const data = await res.json();
      if (data.success) {
        showToast(`✓ Cloud Snapshot Created (${data.timestamp || "Saved"})`);
      } else {
        showToast("Snapshot failed: " + (data.error || "Unknown"));
      }
    } catch (err: any) {
      showToast("Snapshot error: " + err.message);
    }
  };

  // Staging Enhancement #2: Preview as Customer Toggle
  const toggleCustomerPreview = () => {
    const next = !isCustomerPreview;
    setIsCustomerPreview(next);
    if (next) {
      // Exit admin view to storefront
      window.location.hash = "#custom";
      showToast("Viewing customer storefront as seen on hookandchain.co");
    } else {
      window.location.hash = "#admin";
      showToast("Returned to Artisan Studio Admin Workbench");
    }
  };

  // Staging Enhancement #3: Scheduled Drop Timer
  const handleScheduleDrop = () => {
    if (!scheduledDateTime) {
      console.warn("Please select a valid drop launch date and time.");
      return;
    }
    try {
      const drops = JSON.parse(localStorage.getItem("hc_scheduled_drops") || "[]");
      drops.push({
        id: `drop_${Date.now()}`,
        bagName: scheduledBagName,
        scheduledTime: new Date(scheduledDateTime).toISOString(),
        status: "scheduled"
      });
      localStorage.setItem("hc_scheduled_drops", JSON.stringify(drops));
      setShowScheduleModal(false);
      showToast(`✓ Scheduled "${scheduledBagName}" to publish at ${new Date(scheduledDateTime).toLocaleString()}`);
    } catch (err: any) {
      console.warn("Failed to schedule drop: " + err.message);
    }
  };

  return (
    <>
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-4 right-4 z-[9999999] bg-stone-900 text-white px-4 py-2.5 rounded-xl shadow-2xl border border-stone-700 text-xs font-bold flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Floating Status & Staging Toolbelt Bar (Rendered bottom-right, desktop only to avoid mobile overlap) */}
      <div 
        id="hc-staging-toolbelt"
        className="hidden md:flex fixed bottom-4 right-4 z-[999998] items-center gap-2"
        style={{ fontFamily: "-apple-system, BlinkMacSystemFont, 'Plus Jakarta Sans', Roboto, sans-serif" }}
      >
        {/* Module 1 #5: Safe Environment Header / Footer Badge */}
        {isLiveDomain ? (
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-950/90 text-emerald-300 border border-emerald-500/60 shadow-lg text-xs font-bold backdrop-blur-xs">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>🟢 Live Production (hookandchain.co)</span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 bg-stone-950/90 text-white p-1.5 pl-3 rounded-full border border-stone-800 shadow-2xl backdrop-blur-md text-xs font-medium">
            <div className="flex items-center gap-1.5 font-bold text-amber-400 pr-2">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              <span>🧪 Staging Sandbox</span>
            </div>

            {/* Staging Tool #2: Preview as Customer */}
            <button
              type="button"
              onClick={toggleCustomerPreview}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer transition-all ${
                isCustomerPreview
                  ? "bg-amber-500 text-stone-950 shadow-xs"
                  : "bg-stone-800 hover:bg-stone-700 text-stone-300"
              }`}
              title="Toggle between studio admin and customer perspective"
            >
              {isCustomerPreview ? "👀 Customer View" : "🛠️ Studio View"}
            </button>

            {/* Staging Tool #1: Clear Sandbox */}
            <button
              type="button"
              onClick={handleClearSandbox}
              className="px-2.5 py-1 rounded-full bg-rose-950 hover:bg-rose-900 text-rose-300 border border-rose-800 text-[11px] font-bold cursor-pointer transition-all"
              title="Purge dummy test orders and simulated POS tickets"
            >
              🧹 Clear Sandbox
            </button>

            {/* Staging Tool #3: Scheduled Drop */}
            <button
              type="button"
              onClick={() => setShowScheduleModal(true)}
              className="px-2.5 py-1 rounded-full bg-stone-800 hover:bg-stone-700 text-stone-300 text-[11px] font-bold cursor-pointer transition-all"
              title="Schedule a future drop launch date/time"
            >
              ⏱️ Drop Timer
            </button>

            {/* Staging Tool #6: Snapshot Backup */}
            <button
              type="button"
              onClick={handleCreateSnapshot}
              className="px-2 py-1 rounded-full bg-stone-800 hover:bg-stone-700 text-stone-300 text-[11px] font-bold cursor-pointer transition-all"
              title="Create Cloud Backup Snapshot"
            >
              💾 Backup
            </button>
            {/* Staging Tool #7: Studio Settings Hub */}
            <button
              type="button"
              onClick={() => {
                if (window.renderStudioSettingsHub) {
                  window.renderStudioSettingsHub();
                } else {
                  showToast("Settings module not loaded");
                }
              }}
              className="px-2 py-1 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-900 text-[11px] font-bold cursor-pointer transition-all ml-1"
              title="Open Unified Studio Settings Hub"
            >
              ⚙️ Settings Hub
            </button>

            {/* Staging Tool #8: One-Tap Market POS Quick Access */}
            <button
              type="button"
              onClick={() => {
                if (window.renderMarketsRegister) {
                  window.renderMarketsRegister();
                } else {
                  showToast("Point of Sale module not loaded");
                }
              }}
              className="px-2.5 py-1 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-extrabold cursor-pointer transition-all shadow-xs ml-1 flex items-center gap-1"
              title="Launch Market Point of Sale"
            >
              <span>📟</span>
              <span>Market POS</span>
            </button>
          </div>
        )}
      </div>

      {/* Scheduled Drop Modal */}
      {showScheduleModal && (
        <div className="fixed inset-0 z-[999999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white text-stone-900 w-full max-w-md rounded-2xl p-5 shadow-2xl border border-stone-200 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-stone-200">
              <div className="flex items-center gap-2">
                <span className="text-xl">⏱️</span>
                <h3 className="font-extrabold text-sm text-stone-900">Schedule VIP / Bag Drop Timer</h3>
              </div>
              <button 
                type="button"
                onClick={() => setShowScheduleModal(false)}
                className="w-7 h-7 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-600 font-bold text-xs"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-stone-600">
              Set a target drop launch date and time. When the timer arrives, this bag automatically transitions from <strong>Draft</strong> to <strong>Active</strong> in your live storefront catalog.
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">Select Ready-Made Bag / Pattern</label>
                <input
                  type="text"
                  value={scheduledBagName}
                  onChange={e => setScheduledBagName(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-300 rounded-lg text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">Drop Launch Date & Time</label>
                <input
                  type="datetime-local"
                  value={scheduledDateTime}
                  onChange={e => setScheduledDateTime(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-300 rounded-lg text-xs"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowScheduleModal(false)}
                className="px-4 py-2 rounded-lg border border-stone-300 text-xs font-bold text-stone-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleScheduleDrop}
                className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-extrabold"
              >
                Confirm Drop Schedule
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

// Global initializer
declare global {
  interface Window {
    StagingAndAdminBar: typeof StagingAndAdminBar;
    initStagingAndAdminBar: () => void;
  }
}

window.initStagingAndAdminBar = function () {
  let root = document.getElementById("hc-staging-bar-root");
  if (!root) {
    root = document.createElement("div");
    root.id = "hc-staging-bar-root";
    document.body.appendChild(root);
  }
  const target = root as HTMLElement & { _reactRoot?: ReactDOM.Root };
  if (!target._reactRoot) {
    target._reactRoot = ReactDOM.createRoot(target);
  }
  target._reactRoot.render(React.createElement(StagingAndAdminBar, {}));
};

window.StagingAndAdminBar = StagingAndAdminBar;

// Auto-run when loaded
if (typeof window !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => window.initStagingAndAdminBar());
  } else {
    window.initStagingAndAdminBar();
  }
}
