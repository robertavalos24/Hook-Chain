const fs = require('fs');

console.log("Generating modern, touch-friendly POS with Camera QR Scanner and Global Mode Toggle...");

const cameraScannerCode = `
function CameraQRScannerModal({ isOpen, onClose, onScan, catalog, allItems }) {
  if (!isOpen) return null;
  const videoRef = C.useRef(null);
  const streamRef = C.useRef(null);
  const animRef = C.useRef(null);
  const [hasPermission, setHasPermission] = C.useState(null);
  const [facingMode, setFacingMode] = C.useState("environment");
  const [torchOn, setTorchOn] = C.useState(false);
  const [torchAvailable, setTorchAvailable] = C.useState(false);
  const [lastScannedText, setLastScannedText] = C.useState("");
  const [scanStatus, setScanStatus] = C.useState(null);
  const [manualCode, setManualCode] = C.useState("");
  const [isProcessing, setIsProcessing] = C.useState(false);
  const lastScanTimeRef = C.useRef(0);

  // Play audio chime
  const playChime = () => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.12);
    } catch(e) {}
  };

  const handleDecodedString = (text) => {
    if (!text || isProcessing) return;
    const now = Date.now();
    if (now - lastScanTimeRef.current < 1800) return;
    lastScanTimeRef.current = now;
    setIsProcessing(true);

    playChime();
    if (navigator.vibrate) {
      try { navigator.vibrate([60, 40, 60]); } catch(e) {}
    }

    setLastScannedText(text);

    // Parse URL or payload
    let targetId = "";
    let targetName = "";
    let targetColor = "";
    let targetPrice = 0;

    try {
      if (text.startsWith("http://") || text.startsWith("https://") || text.includes("?")) {
        const url = new URL(text, window.location.origin);
        targetId = url.searchParams.get("bagId") || url.searchParams.get("selectedBag") || url.searchParams.get("id") || "";
        targetName = url.searchParams.get("name") || url.searchParams.get("bagName") || "";
        targetColor = url.searchParams.get("color") || url.searchParams.get("colorway") || "";
        const pStr = url.searchParams.get("price");
        if (pStr) targetPrice = parseFloat(pStr);
      } else if (text.startsWith("{") && text.endsWith("}")) {
        const data = JSON.parse(text);
        targetId = data.id || "";
        targetName = data.name || data.bagName || "";
        targetColor = data.colorway || data.color || "";
        targetPrice = Number(data.price) || 0;
      } else {
        targetName = text.trim();
        targetId = text.trim();
      }
    } catch(e) {
      targetName = text.trim();
    }

    // Match in catalog first
    let matchedItem = null;
    if (targetId) {
      matchedItem = catalog.find(it => String(it.id).toLowerCase() === String(targetId).toLowerCase());
    }
    if (!matchedItem && targetName) {
      matchedItem = catalog.find(it => it.name.toLowerCase().trim() === targetName.toLowerCase().trim());
    }
    if (!matchedItem && targetName) {
      matchedItem = catalog.find(it => it.name.toLowerCase().includes(targetName.toLowerCase().trim()) || targetName.toLowerCase().includes(it.name.toLowerCase().trim()));
    }

    // If still not matched, check all studio items
    if (!matchedItem && allItems) {
      if (targetId) {
        matchedItem = allItems.find(it => String(it.id).toLowerCase() === String(targetId).toLowerCase());
      }
      if (!matchedItem && targetName) {
        matchedItem = allItems.find(it => it.name.toLowerCase().trim() === targetName.toLowerCase().trim());
      }
    }

    if (matchedItem) {
      setScanStatus({
        success: true,
        item: matchedItem,
        message: "Added: " + matchedItem.name + " ($" + (matchedItem.price || 65).toFixed(2) + ")"
      });
      onScan(matchedItem);
    } else {
      // Create fallback item from QR details
      const fallbackItem = {
        id: targetId || "qr-" + Date.now(),
        name: targetName || "Artisan Handcrafted Bag",
        colorway: targetColor || "Scanned Artisan Piece",
        price: targetPrice || 65,
        stock: 1,
        imageUrl: ""
      };
      setScanStatus({
        success: true,
        item: fallbackItem,
        message: "Added Scanned Tag: " + fallbackItem.name + " ($" + fallbackItem.price.toFixed(2) + ")"
      });
      onScan(fallbackItem);
    }

    setTimeout(() => {
      setIsProcessing(false);
    }, 1200);
  };

  // Start Camera Stream
  C.useEffect(() => {
    let active = true;
    setHasPermission(null);
    setTorchAvailable(false);
    setTorchOn(false);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setHasPermission(false);
      return;
    }

    navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: facingMode,
        width: { ideal: 1280 },
        height: { ideal: 720 }
      }
    }).then(stream => {
      if (!active) {
        stream.getTracks().forEach(t => t.stop());
        return;
      }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(e => console.warn("Video playback error:", e));
      }
      setHasPermission(true);

      // Check torch capability
      const track = stream.getVideoTracks()[0];
      if (track && track.getCapabilities && track.getCapabilities().torch) {
        setTorchAvailable(true);
      }
    }).catch(err => {
      console.warn("Camera access error:", err);
      if (active) setHasPermission(false);
    });

    return () => {
      active = false;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
        streamRef.current = null;
      }
      if (animRef.current) {
        cancelAnimationFrame(animRef.current);
      }
    };
  }, [facingMode]);

  // Frame scanner loop
  C.useEffect(() => {
    if (!hasPermission) return;
    let running = true;
    let canvas = null;
    let ctx = null;

    const checkBarcodeDetector = 'BarcodeDetector' in window;
    let barcodeDetector = null;
    if (checkBarcodeDetector) {
      try {
        barcodeDetector = new window.BarcodeDetector({ formats: ['qr_code'] });
      } catch(e) {}
    }

    const scanLoop = async () => {
      if (!running) return;
      const video = videoRef.current;
      if (video && video.readyState >= 2 && !isProcessing) {
        let detected = "";

        // 1. Try native BarcodeDetector
        if (barcodeDetector) {
          try {
            const results = await barcodeDetector.detect(video);
            if (results && results.length > 0 && results[0].rawValue) {
              detected = results[0].rawValue;
            }
          } catch(e) {}
        }

        // 2. Try window.jsQR fallback
        if (!detected && window.jsQR) {
          try {
            if (!canvas) {
              canvas = document.createElement("canvas");
              ctx = canvas.getContext("2d", { willReadFrequently: true });
            }
            if (canvas && ctx && video.videoWidth > 0 && video.videoHeight > 0) {
              canvas.width = Math.min(640, video.videoWidth);
              canvas.height = Math.min(480, video.videoHeight);
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const qrResult = window.jsQR(imgData.data, imgData.width, imgData.height, {
                inversionAttempts: "dontInvert"
              });
              if (qrResult && qrResult.data) {
                detected = qrResult.data;
              }
            }
          } catch(e) {}
        }

        if (detected) {
          handleDecodedString(detected);
        }
      }

      if (running) {
        animRef.current = requestAnimationFrame(scanLoop);
      }
    };

    animRef.current = requestAnimationFrame(scanLoop);

    return () => {
      running = false;
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [hasPermission, isProcessing]);

  // Toggle Torch
  const toggleTorch = async () => {
    if (!streamRef.current) return;
    const track = streamRef.current.getVideoTracks()[0];
    if (track && track.applyConstraints) {
      try {
        await track.applyConstraints({
          advanced: [{ torch: !torchOn }]
        });
        setTorchOn(!torchOn);
      } catch(e) {}
    }
  };

  return t.jsxDEV("div", {
    className: "fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-fadeIn",
    children: t.jsxDEV("div", {
      className: "w-full max-w-md bg-stone-900 border border-stone-700 rounded-3xl overflow-hidden shadow-2xl flex flex-col text-white max-h-[92vh]",
      children: [
        // Header
        t.jsxDEV("div", {
          className: "flex items-center justify-between px-5 py-4 border-b border-stone-800 bg-stone-950/80",
          children: [
            t.jsxDEV("div", {
              className: "flex items-center gap-2.5",
              children: [
                t.jsxDEV("div", {
                  className: "w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/40 flex items-center justify-center",
                  children: t.jsxDEV(tl, { size: 20 })
                }),
                t.jsxDEV("div", {
                  children: [
                    t.jsxDEV("h3", { className: "font-bold text-sm text-stone-100", children: "POS Camera QR Scanner" }),
                    t.jsxDEV("p", { className: "text-xs text-stone-400", children: "Point at care tag or price QR to ring up instantly" })
                  ]
                })
              ]
            }),
            t.jsxDEV("button", {
              type: "button",
              onClick: onClose,
              className: "w-9 h-9 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 flex items-center justify-center transition-colors cursor-pointer",
              children: t.jsxDEV(on, { size: 18 })
            })
          ]
        }),

        // Viewfinder Area
        t.jsxDEV("div", {
          className: "relative w-full aspect-square bg-black overflow-hidden flex items-center justify-center",
          children: [
            t.jsxDEV("video", {
              ref: videoRef,
              className: "w-full h-full object-cover",
              playsInline: true,
              muted: true,
              autoPlay: true
            }),

            // Scanning Overlay Target Frame
            t.jsxDEV("div", {
              className: "absolute inset-0 pointer-events-none flex items-center justify-center p-8",
              children: t.jsxDEV("div", {
                className: "relative w-64 h-64 border-2 " + (isProcessing ? "border-emerald-400 shadow-[0_0_25px_rgba(52,211,153,0.6)]" : "border-amber-400/80") + " rounded-2xl transition-all duration-200",
                children: [
                  // Corner brackets
                  t.jsxDEV("div", { className: "absolute -top-1 -left-1 w-6 h-6 border-t-4 border-l-4 border-amber-400 rounded-tl-lg" }),
                  t.jsxDEV("div", { className: "absolute -top-1 -right-1 w-6 h-6 border-t-4 border-r-4 border-amber-400 rounded-tr-lg" }),
                  t.jsxDEV("div", { className: "absolute -bottom-1 -left-1 w-6 h-6 border-b-4 border-l-4 border-amber-400 rounded-bl-lg" }),
                  t.jsxDEV("div", { className: "absolute -bottom-1 -right-1 w-6 h-6 border-b-4 border-r-4 border-amber-400 rounded-br-lg" }),

                  // Scanning red/laser beam
                  t.jsxDEV("div", {
                    className: "absolute left-2 right-2 h-0.5 bg-gradient-to-r from-transparent via-amber-400 to-transparent " + (isProcessing ? "top-1/2 bg-emerald-400" : "animate-pulse top-1/2 -translate-y-1/2")
                  }),

                  // Status badge inside frame
                  scanStatus && t.jsxDEV("div", {
                    className: "absolute -bottom-10 left-0 right-0 text-center",
                    children: t.jsxDEV("span", {
                      className: "px-3 py-1 text-xs font-bold rounded-full bg-emerald-500 text-white shadow-lg animate-bounce",
                      children: scanStatus.message
                    })
                  })
                ]
              })
            }),

            // Permission denied state
            hasPermission === false && t.jsxDEV("div", {
              className: "absolute inset-0 bg-stone-900/90 p-6 flex flex-col items-center justify-center text-center",
              children: [
                t.jsxDEV("div", { className: "w-12 h-12 rounded-full bg-red-500/20 text-red-400 flex items-center justify-center mb-3", children: t.jsxDEV(tl, { size: 24 }) }),
                t.jsxDEV("h4", { className: "text-sm font-bold mb-1", children: "Camera Access Unavailable" }),
                t.jsxDEV("p", { className: "text-xs text-stone-400 mb-4 max-w-xs", children: "Please check your browser permissions or use the quick test buttons below." }),
                t.jsxDEV("button", {
                  type: "button",
                  onClick: () => setFacingMode(f => f === "environment" ? "user" : "environment"),
                  className: "px-3 py-1.5 rounded-lg bg-stone-800 text-xs font-medium text-stone-200 hover:bg-stone-700",
                  children: "Retry Camera"
                })
              ]
            }),

            // Controls overlay (Flip camera / Torch)
            t.jsxDEV("div", {
              className: "absolute top-3 right-3 flex items-center gap-2",
              children: [
                torchAvailable && t.jsxDEV("button", {
                  type: "button",
                  onClick: toggleTorch,
                  className: "p-2.5 rounded-full bg-black/60 hover:bg-black/80 text-white border border-white/20 transition-all cursor-pointer backdrop-blur-xs",
                  title: "Toggle Flashlight",
                  children: t.jsxDEV(Y1, { size: 16, className: torchOn ? "text-amber-300" : "text-stone-300" })
                }),
                t.jsxDEV("button", {
                  type: "button",
                  onClick: () => setFacingMode(f => f === "environment" ? "user" : "environment"),
                  className: "p-2.5 rounded-full bg-black/60 hover:bg-black/80 text-white border border-white/20 transition-all cursor-pointer backdrop-blur-xs",
                  title: "Switch Camera",
                  children: t.jsxDEV(tl, { size: 16 })
                })
              ]
            })
          ]
        }),

        // Quick Tag Test / Manual Input Footer
        t.jsxDEV("div", {
          className: "p-4 bg-stone-950 border-t border-stone-800 flex flex-col gap-3",
          children: [
            t.jsxDEV("div", {
              className: "flex items-center gap-2",
              children: [
                t.jsxDEV("input", {
                  type: "text",
                  value: manualCode,
                  onChange: (e) => setManualCode(e.target.value),
                  onKeyDown: (e) => {
                    if (e.key === "Enter" && manualCode.trim()) {
                      handleDecodedString(manualCode.trim());
                      setManualCode("");
                    }
                  },
                  placeholder: "Scan barcode / paste QR URL / SKU...",
                  className: "flex-1 px-3 py-2 rounded-xl bg-stone-900 border border-stone-700 text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-500"
                }),
                t.jsxDEV("button", {
                  type: "button",
                  onClick: () => {
                    if (manualCode.trim()) {
                      handleDecodedString(manualCode.trim());
                      setManualCode("");
                    }
                  },
                  disabled: !manualCode.trim(),
                  className: "px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-bold transition-all cursor-pointer flex items-center gap-1",
                  children: [t.jsxDEV(us, { size: 14 }), "Add"]
                })
              ]
            }),

            // 1-Tap Sample Bag Tag Bar
            t.jsxDEV("div", {
              className: "flex flex-col gap-1.5",
              children: [
                t.jsxDEV("span", { className: "text-[11px] uppercase tracking-wider text-stone-400 font-semibold", children: "Quick Test Bag Tags:" }),
                t.jsxDEV("div", {
                  className: "flex flex-wrap gap-1.5",
                  children: (catalog.slice(0, 3).length > 0 ? catalog.slice(0, 3) : (allItems ? allItems.slice(0, 3) : [])).map(it => t.jsxDEV("button", {
                    key: it.id,
                    type: "button",
                    onClick: () => handleDecodedString(it.name),
                    className: "px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-[11px] font-medium text-stone-200 border border-stone-700 flex items-center gap-1 transition-colors cursor-pointer",
                    children: [
                      t.jsxDEV("span", { children: "🏷️" }),
                      t.jsxDEV("span", { className: "truncate max-w-[120px]", children: it.name }),
                      t.jsxDEV("span", { className: "text-amber-400 font-bold", children: "$" + (it.price || 65) })
                    ]
                  }))
                })
              ]
            }),

            // Action Footer
            t.jsxDEV("div", {
              className: "flex items-center justify-between pt-1",
              children: [
                t.jsxDEV("span", {
                  className: "text-[11px] text-stone-400",
                  children: isProcessing ? "⚡ QR Code Detected!" : "Point camera at any Hook & Chain tag"
                }),
                t.jsxDEV("button", {
                  type: "button",
                  onClick: onClose,
                  className: "px-4 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-xs font-bold text-stone-200 transition-colors cursor-pointer",
                  children: "Done Scanning"
                })
              ]
            })
          ]
        })
      ]
    })
  });
}
`;

// Now let's write the modern KP function
const modernKP = `function KP({onExit:s,onNavigate:e,selectedMarketId:n}){
  const{markets:a,updateMarket:i,recordSquareMarketSale:c,materials:u,recipes:p}=_r(),
  {currentColors:h}=Wo(),
  // Mode toggle: "market" vs "studio_direct"
  [b,N]=C.useState(()=>{
    if(n&&(n==="studio_direct"||a.some(At=>At.id===n)))return n;
    const Te=new Date().toISOString().split("T")[0],
    $e=a.find(At=>At.startDate===Te);
    return $e?$e.id:((a.filter(At=>At.status!=="completed"&&At.status!=="cancelled").sort((At,qe)=>new Date(At.startDate).getTime()-new Date(qe.startDate).getTime())[0])||a[0]||{}).id||"studio_direct";
  }),
  isStudioMode = (b === "studio_direct"),
  g=C.useMemo(()=>{
    if(isStudioMode){
      return{id:"studio_direct",name:"Studio & Direct Sales",location:"Private Studio / Direct Client",fee:0,grossRevenue:0,bagsSold:0,bagTargets:[],salesHistory:[]};
    }
    return a.find(Te=>Te.id===b)||a[0]||null;
  },[a,b,isStudioMode]),
  [B,E]=C.useState(!1), // sunlight high-contrast
  [d,m]=C.useState(""), // search query
  [selectedCategory, setSelectedCategory]=C.useState("all"), // category icon filter
  [w,O]=C.useState(!1), // custom sale modal
  [activeCheckoutItem, setActiveCheckoutItem]=C.useState(null), // single item or cart checkout
  [activeTaxTicket, setActiveTaxTicket]=C.useState(null), // donation ticket
  [isScannerOpen, setIsScannerOpen]=C.useState(false), // Camera QR scanner modal
  [cart, setCart]=C.useState([]), // Active POS Cart
  [cartDrawerOpen, setCartDrawerOpen]=C.useState(false),
  [toastMessage, setToastMessage]=C.useState(null),
  
  // Custom sale form state
  [y,v]=C.useState(""),
  [x,S]=C.useState(""),
  [T,k]=C.useState("Custom Studio Commission"),
  [$,P]=C.useState(65),
  [wt,zt]=C.useState("SQUARE_TAP"),
  [Lt,Mt]=C.useState(1),
  [Nt,Rt]=C.useState(""),
  [Dt,Ft]=C.useState(""),
  [jt,Kt]=C.useState(""),
  
  // Checkout Modal state
  [discountPercent, setDiscountPercent]=C.useState(0),
  [discountAmount, setDiscountAmount]=C.useState(0),
  [cashTendered, setCashTendered]=C.useState(""),
  [customerName, setCustomerName]=C.useState(""),
  [customerEmail, setCustomerEmail]=C.useState(""),
  [saleNotes, setSaleNotes]=C.useState(""),
  [isRecordingSale, setIsRecordingSale]=C.useState(false),
  [lastCompletedSale, setLastCompletedSale]=C.useState(null);

  // Show Toast
  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Add Item to Cart
  const addToCart = (item) => {
    setCart(prev => {
      const existing = prev.find(ci => ci.id === item.id);
      if (existing) {
        return prev.map(ci => ci.id === item.id ? { ...ci, quantity: ci.quantity + 1 } : ci);
      }
      return [...prev, { ...item, quantity: 1 }];
    });
    showToast("✓ Added " + item.name + " ($" + (item.price || 65).toFixed(2) + ") to cart");
  };

  // Remove / Decrement from Cart
  const updateCartQuantity = (itemId, delta) => {
    setCart(prev => {
      return prev.map(ci => {
        if (ci.id === itemId) {
          const nq = ci.quantity + delta;
          return nq > 0 ? { ...ci, quantity: nq } : null;
        }
        return ci;
      }).filter(Boolean);
    });
  };

  // All studio items for scanner lookup
  const allStudioItems = C.useMemo(() => {
    return (u || []).filter(Te => Te.category === "Ready-Made Bags" || Te.unit === "bags" || ["bag","strap","handle"].includes(Te.retailType||"")).map(Te => ({
      id: Te.id,
      name: Te.name,
      colorway: Te.colorHex || "Ready-Made",
      price: Fb(Te, p) || (typeof Te.retailSurcharge === "number" && Te.retailSurcharge > 0 ? Te.retailSurcharge : Te.retailPrice && Number(Te.retailPrice) > 0 ? Number(Te.retailPrice) : Te.unitCost ? Math.round(Number(Te.unitCost) * 2.5) : 65),
      stock: Te.stock || 0,
      imageUrl: Te.imageUrl || "",
      categoryType: "studio"
    }));
  }, [u, p]);

  // Inventory Filtering:
  // In Market Mode: STRICTLY only items targeted for this market (g.bagTargets)
  // In Studio Mode: Ready-made studio inventory on hand
  const ft = C.useMemo(() => {
    if (isStudioMode) {
      return allStudioItems;
    }
    if (!g || !g.bagTargets || g.bagTargets.length === 0) {
      return [];
    }
    return g.bagTargets.map(Te => {
      const $e = (u || []).find(Wt => Wt.name.toLowerCase().trim() === Te.bagName.toLowerCase().trim()),
      ms = $e ? $e.stock : (Te.completedQuantity || 0);
      return {
        id: Te.id,
        name: Te.bagName,
        colorway: Te.colorway || Te.colorwayOrNotes || "Artisan Craft",
        price: Te.suggestedPrice && Te.suggestedPrice !== 65 ? Te.suggestedPrice : (
          ((u || []).find(Wt => Wt.name.toLowerCase().trim() === Te.bagName.toLowerCase().trim()) ? Fb(u.find(Wt => Wt.name.toLowerCase().trim() === Te.bagName.toLowerCase().trim()), p) : 0) ||
          ((p || []).find(Rc => Rc.name.toLowerCase().trim() === Te.bagName.toLowerCase().trim()) ? p.find(Rc => Rc.name.toLowerCase().trim() === Te.bagName.toLowerCase().trim()).retailPrice : 0) ||
          Te.suggestedPrice || 65
        ),
        stock: Math.max(0, ms),
        imageUrl: Te.imageUrl || "",
        categoryType: "market"
      };
    });
  }, [isStudioMode, g, u, p, allStudioItems]);

  // Filtered by search & category
  const filteredInventory = C.useMemo(() => {
    return ft.filter(Te => {
      // Search text match
      const q = d.toLowerCase().trim();
      const matchesSearch = !q || Te.name.toLowerCase().includes(q) || (Te.colorway && Te.colorway.toLowerCase().includes(q));
      if (!matchesSearch) return false;

      // Category icon filter match
      if (selectedCategory === "all") return true;
      const lower = Te.name.toLowerCase();
      if (selectedCategory === "totes") {
        return lower.includes("tote") || lower.includes("shopper") || lower.includes("market");
      }
      if (selectedCategory === "crossbody") {
        return lower.includes("crossbody") || lower.includes("clutch") || lower.includes("pouch") || lower.includes("mini");
      }
      if (selectedCategory === "backpacks") {
        return lower.includes("backpack") || lower.includes("sling") || lower.includes("pack");
      }
      if (selectedCategory === "accessories") {
        return lower.includes("strap") || lower.includes("handle") || lower.includes("accessory") || lower.includes("charm");
      }
      if (selectedCategory === "in_stock") {
        return Te.stock > 0;
      }
      if (selectedCategory === "low_stock") {
        return Te.stock > 0 && Te.stock <= 2;
      }
      return true;
    });
  }, [ft, d, selectedCategory]);

  // Inventory category counts
  const categoryCounts = C.useMemo(() => {
    return {
      all: ft.length,
      totes: ft.filter(i => /tote|shopper|market/i.test(i.name)).length,
      crossbody: ft.filter(i => /crossbody|clutch|pouch|mini/i.test(i.name)).length,
      backpacks: ft.filter(i => /backpack|sling|pack/i.test(i.name)).length,
      accessories: ft.filter(i => /strap|handle|accessory|charm/i.test(i.name)).length,
      in_stock: ft.filter(i => i.stock > 0).length,
      low_stock: ft.filter(i => i.stock > 0 && i.stock <= 2).length,
    };
  }, [ft]);

  // Cart Totals
  const cartItemCount = C.useMemo(() => cart.reduce((acc, it) => acc + it.quantity, 0), [cart]);
  const cartSubtotal = C.useMemo(() => cart.reduce((acc, it) => acc + ((it.price || 65) * it.quantity), 0), [cart]);

  // Open Checkout for single item or cart
  const handleOpenCheckout = (item) => {
    setActiveCheckoutItem(item);
    setDiscountPercent(0);
    setDiscountAmount(0);
    setCashTendered("");
    setCustomerName("");
    setCustomerEmail("");
    setSaleNotes("");
    wt === "DONATION" ? zt("SQUARE_TAP") : null;
  };

  // Checkout calculations
  const checkoutSubtotal = activeCheckoutItem === "CART" ? cartSubtotal : (activeCheckoutItem ? ((activeCheckoutItem.price || 65) * (activeCheckoutItem.quantity || 1)) : 0);
  const checkoutDiscount = discountPercent > 0 ? (checkoutSubtotal * (discountPercent / 100)) : (discountAmount > 0 ? Math.min(checkoutSubtotal, discountAmount) : 0);
  const checkoutTotal = Math.max(0, checkoutSubtotal - checkoutDiscount);
  const cashGiven = parseFloat(cashTendered) || 0;
  const changeDue = Math.max(0, cashGiven - checkoutTotal);

  // Complete Sale
  const handleExecuteSale = async () => {
    if (!activeCheckoutItem || isRecordingSale) return;
    setIsRecordingSale(true);

    try {
      const isCart = activeCheckoutItem === "CART";
      const saleBagName = isCart 
        ? cart.map(c => c.name + " (x" + c.quantity + ")").join(", ") 
        : activeCheckoutItem.name;
      const saleQty = isCart ? cartItemCount : (activeCheckoutItem.quantity || 1);
      const isDonation = wt === "DONATION";

      if (c) {
        const saleResult = await c({
          marketId: isStudioMode ? "studio_direct" : (g ? g.id : "market"),
          marketName: isStudioMode ? "Studio & Direct Sales" : ((g && g.name) || "Market Booth"),
          bagName: saleBagName,
          amount: isDonation ? 0 : checkoutTotal,
          quantity: saleQty,
          tenderType: wt,
          customerName: customerName.trim() || undefined,
          customerEmail: customerEmail.trim() || undefined,
          note: isDonation 
            ? ("[TAX WRITE-OFF DONATION] Event: " + ((g && g.name) || "Market") + ". FMV: $" + checkoutSubtotal.toFixed(2) + ". " + saleNotes).trim() 
            : saleNotes.trim() || undefined
        });

        if (isDonation) {
          setActiveTaxTicket({
            ticketId: (saleResult && saleResult.orderCreated && saleResult.orderCreated.id) ? ("DON-" + saleResult.orderCreated.id.slice(-6).toUpperCase()) : ("DON-" + Date.now().toString().slice(-6)),
            marketName: isStudioMode ? "Studio Direct" : ((g && g.name) || "Market Event"),
            bagName: saleBagName,
            fairMarketValue: checkoutSubtotal,
            quantity: saleQty,
            purpose: "Booth Giveaway / Charity / Convention Prize Donation",
            recipient: customerName.trim() || "Event Winner / Organization",
            date: new Date().toISOString()
          });
        }
      }

      // If cart was checked out, clear cart
      if (isCart) {
        setCart([]);
      }

      setLastCompletedSale({
        bagName: saleBagName,
        total: checkoutTotal,
        tenderType: wt,
        changeDue: wt === "CASH" && changeDue > 0 ? changeDue : null,
        recipient: customerName || "Customer",
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      });

      setActiveCheckoutItem(null);
      showToast("🎉 Sale recorded: $" + checkoutTotal.toFixed(2) + " (" + wt + ")");
    } catch(err) {
      console.error("Sale record error:", err);
      showToast("⚠️ Could not record sale. Please verify network.");
    } finally {
      setIsRecordingSale(false);
    }
  };

  return C.createElement(C.Fragment,null,t.jsxDEV("div",{className:\`min-h-screen transition-colors duration-200 \${B?"bg-amber-50/60 text-stone-950 font-sans":"bg-[#f8f7f5] text-stone-900 font-sans"}\`,children:[
    // POS HEADER
    t.jsxDEV("header",{className:\`sticky top-0 z-30 backdrop-blur-md border-b \${B?"bg-white/95 border-stone-300 shadow-sm":"bg-white/90 border-stone-200 shadow-2xs"}\`,children:
      t.jsxDEV("div",{className:"max-w-7xl mx-auto px-4 sm:px-6 py-3",children:
        t.jsxDEV("div",{className:"flex flex-col md:flex-row md:items-center md:justify-between gap-3",children:[
          // Brand & Mode Title
          t.jsxDEV("div",{className:"flex items-center gap-3",children:[
            t.jsxDEV("button",{
              type:"button",
              onClick:s,
              className:"p-2.5 rounded-2xl hover:bg-stone-100 active:scale-95 text-stone-600 transition-all cursor-pointer border border-stone-200/80 shadow-2xs",
              title:"Back to Dashboard",
              children:t.jsxDEV(Tw,{size:20})
            }),
            t.jsxDEV("div",{children:[
              t.jsxDEV("div",{className:"flex items-center gap-2",children:[
                t.jsxDEV("h1",{className:"text-lg sm:text-xl font-serif font-bold text-stone-900 tracking-tight",children:"Hook & Chain POS"}),
                // Mode indicator badge
                t.jsxDEV("span",{
                  className:\`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider border \${isStudioMode ? "bg-amber-100 text-amber-900 border-amber-300" : "bg-emerald-100 text-emerald-900 border-emerald-300"}\`,
                  children:[
                    t.jsxDEV("span",{className:\`w-1.5 h-1.5 rounded-full \${isStudioMode ? "bg-amber-600" : "bg-emerald-600 animate-pulse"}\`}),
                    isStudioMode ? "Studio & Direct POS" : "Live Market Register"
                  ]
                })
              ]}),
              t.jsxDEV("p",{className:"text-xs text-stone-500",children:
                isStudioMode 
                  ? "Direct client orders, commissions, and on-hand studio bags" 
                  : ((g && g.name) || "Market Booth") + " • " + (ft.length) + " items targeted"
              })
            ]})
          ]}),

          // GLOBAL MODE TOGGLE SWITCH & ACTION CONTROLS
          t.jsxDEV("div",{className:"flex flex-wrap items-center gap-2.5 sm:gap-3",children:[
            // The Global Mode Toggle Switch
            t.jsxDEV("div",{
              className:"flex items-center bg-stone-100/90 p-1 rounded-2xl border border-stone-300 shadow-2xs",
              children:[
                // Market Mode Toggle Button
                t.jsxDEV("button",{
                  type:"button",
                  onClick:()=>{
                    if(isStudioMode){
                      const firstMkt = a.find(m => m.id !== "studio_direct") || a[0];
                      N(firstMkt ? firstMkt.id : "");
                      showToast("Switched to Market Mode (Booth-Specific Inventory)");
                    }
                  },
                  className:\`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 \${!isStudioMode ? "bg-emerald-800 text-white shadow-xs scale-[1.02]" : "text-stone-600 hover:text-stone-900 hover:bg-stone-200/60"}\`,
                  children:[
                    t.jsxDEV("span",{className:"text-sm",children:"🎪"}),
                    t.jsxDEV("span",{className:"font-bold tracking-tight",children:"Market Mode"})
                  ]
                }),
                // Studio Mode Toggle Button
                t.jsxDEV("button",{
                  type:"button",
                  onClick:()=>{
                    if(!isStudioMode){
                      N("studio_direct");
                      showToast("Switched to Studio / Direct Sale (All On-Hand Ready Bags)");
                    }
                  },
                  className:\`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 \${isStudioMode ? "bg-amber-700 text-white shadow-xs scale-[1.02]" : "text-stone-600 hover:text-stone-900 hover:bg-stone-200/60"}\`,
                  children:[
                    t.jsxDEV("span",{className:"text-sm",children:"✨"}),
                    t.jsxDEV("span",{className:"font-bold tracking-tight",children:"Studio / Direct"})
                  ]
                })
              ]
            }),

            // CAMERA SCANNER BUTTON
            t.jsxDEV("button",{
              type:"button",
              onClick:()=>setIsScannerOpen(true),
              className:"px-3.5 py-2 rounded-2xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 shadow-2xs font-bold text-xs flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer",
              title:"Scan Bag QR Code or Tag",
              children:[
                t.jsxDEV(tl,{size:16,className:"text-amber-700"}),
                t.jsxDEV("span",{className:"hidden sm:inline",children:"Scan Tag QR"}),
                t.jsxDEV("span",{className:"sm:hidden",children:"Scan"})
              ]
            }),

            // Sunlight Mode Toggle
            t.jsxDEV("button",{
              type:"button",
              onClick:()=>E(!B),
              className:\`p-2.5 rounded-2xl border transition-all cursor-pointer shadow-2xs \${B?"bg-amber-200 text-amber-950 border-amber-400":"bg-stone-50 hover:bg-stone-100 text-stone-600 border-stone-200"}\`,
              title:B?"Disable High Contrast Sunlight Mode":"Enable High Contrast Sunlight Mode",
              children:t.jsxDEV(Y1,{size:17})
            }),

            // Custom Sale Button
            t.jsxDEV("button",{
              type:"button",
              onClick:()=>O(true),
              className:"px-3.5 py-2 rounded-2xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition-all active:scale-95 cursor-pointer",
              children:[
                t.jsxDEV(qr,{size:15}),
                t.jsxDEV("span",{className:"hidden sm:inline",children:"Custom Sale"}),
                t.jsxDEV("span",{className:"sm:hidden",children:"Custom"})
              ]
            })
          ]})
        ]})
      })
    }),

    // MAIN CONTENT AREA
    t.jsxDEV("main",{className:"max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-28",children:[
      // Toast Banner
      toastMessage && t.jsxDEV("div",{
        className:"mb-4 px-4 py-3 rounded-2xl bg-emerald-600 text-white font-bold text-sm shadow-lg flex items-center justify-between animate-fadeIn",
        children:[
          t.jsxDEV("div",{className:"flex items-center gap-2",children:[
            t.jsxDEV(rn,{size:18}),
            t.jsxDEV("span",{children:toastMessage})
          ]}),
          t.jsxDEV("button",{onClick:()=>setToastMessage(null),className:"text-white/80 hover:text-white",children:t.jsxDEV(on,{size:16})})
        ]
      }),

      // Market Selector Sub-bar (if in Market Mode)
      !isStudioMode && a.length > 0 && t.jsxDEV("div",{
        className:"mb-5 p-3 rounded-2xl bg-white border border-stone-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5",
        children:[
          t.jsxDEV("div",{className:"flex items-center gap-2.5 text-xs text-stone-600",children:[
            t.jsxDEV("span",{className:"font-bold uppercase tracking-wider text-[10px] text-stone-400",children:"Active Market:"}),
            t.jsxDEV("select",{
              value:b,
              onChange:(e)=>N(e.target.value),
              className:"px-3 py-1.5 rounded-xl bg-stone-50 border border-stone-200 text-xs font-bold text-stone-800 focus:outline-none focus:border-emerald-600 cursor-pointer",
              children:a.map(m => t.jsxDEV("option",{value:m.id,key:m.id,children:[m.name + " (" + (m.location || "Booth") + ")"]}))
            })
          ]}),
          t.jsxDEV("div",{className:"flex items-center gap-3 text-xs text-stone-500",children:[
            t.jsxDEV("span",{children:["Targeted: ", t.jsxDEV("strong",{className:"text-stone-800",children:ft.length + " bags"})]}),
            t.jsxDEV("span",{className:"text-stone-300",children:"|"}),
            t.jsxDEV("span",{children:["Gross: ", t.jsxDEV("strong",{className:"text-emerald-700 font-mono",children:"$" + ((g && g.grossRevenue) || 0).toFixed(2)})]})
          ]})
        ]
      }),

      // SEARCH BAR & CATEGORIZED ICONS
      t.jsxDEV("div",{className:"mb-6 space-y-3.5",children:[
        // Search Input
        t.jsxDEV("div",{className:"relative",children:[
          t.jsxDEV(Qo,{size:18,className:"absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400"}),
          t.jsxDEV("input",{
            type:"text",
            value:d,
            onChange:(e)=>m(e.target.value),
            placeholder:isStudioMode ? "Search ready-made bags, straps, colorways..." : "Search bags targeted for this market...",
            className:"w-full pl-10 pr-10 py-3 rounded-2xl bg-white border border-stone-200 text-sm font-medium text-stone-900 placeholder-stone-400 focus:outline-none focus:border-amber-600 shadow-2xs"
          }),
          d && t.jsxDEV("button",{
            type:"button",
            onClick:()=>m(""),
            className:"absolute right-3.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 p-1",
            children:t.jsxDEV(on,{size:16})
          })
        ]}),

        // Categorized Icons Bar (Touch-friendly category chips)
        t.jsxDEV("div",{
          className:"flex items-center gap-2 overflow-x-auto pb-1.5 no-scrollbar",
          children:[
            // All Bags Tab
            t.jsxDEV("button",{
              type:"button",
              onClick:()=>setSelectedCategory("all"),
              className:\`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer border \${selectedCategory === "all" ? "bg-stone-900 text-white border-stone-900 shadow-xs" : "bg-white text-stone-600 border-stone-200 hover:bg-stone-50"}\`,
              children:[
                t.jsxDEV($s,{size:15}),
                t.jsxDEV("span",{children:"All Items"}),
                t.jsxDEV("span",{className:\`text-[10px] px-1.5 py-0.2 rounded-full font-mono \${selectedCategory === "all" ? "bg-white/20 text-white" : "bg-stone-100 text-stone-600"}\`,children:categoryCounts.all})
              ]
            }),

            // Totes & Shoppers Tab
            t.jsxDEV("button",{
              type:"button",
              onClick:()=>setSelectedCategory("totes"),
              className:\`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer border \${selectedCategory === "totes" ? "bg-stone-900 text-white border-stone-900 shadow-xs" : "bg-white text-stone-600 border-stone-200 hover:bg-stone-50"}\`,
              children:[
                t.jsxDEV("span",{children:"👜"}),
                t.jsxDEV("span",{children:"Totes & Shoppers"}),
                categoryCounts.totes > 0 && t.jsxDEV("span",{className:\`text-[10px] px-1.5 py-0.2 rounded-full font-mono \${selectedCategory === "totes" ? "bg-white/20 text-white" : "bg-stone-100 text-stone-600"}\`,children:categoryCounts.totes})
              ]
            }),

            // Crossbody & Mini Tab
            t.jsxDEV("button",{
              type:"button",
              onClick:()=>setSelectedCategory("crossbody"),
              className:\`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer border \${selectedCategory === "crossbody" ? "bg-stone-900 text-white border-stone-900 shadow-xs" : "bg-white text-stone-600 border-stone-200 hover:bg-stone-50"}\`,
              children:[
                t.jsxDEV("span",{children:"👛"}),
                t.jsxDEV("span",{children:"Crossbody & Mini"}),
                categoryCounts.crossbody > 0 && t.jsxDEV("span",{className:\`text-[10px] px-1.5 py-0.2 rounded-full font-mono \${selectedCategory === "crossbody" ? "bg-white/20 text-white" : "bg-stone-100 text-stone-600"}\`,children:categoryCounts.crossbody})
              ]
            }),

            // Backpacks Tab
            t.jsxDEV("button",{
              type:"button",
              onClick:()=>setSelectedCategory("backpacks"),
              className:\`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer border \${selectedCategory === "backpacks" ? "bg-stone-900 text-white border-stone-900 shadow-xs" : "bg-white text-stone-600 border-stone-200 hover:bg-stone-50"}\`,
              children:[
                t.jsxDEV("span",{children:"🎒"}),
                t.jsxDEV("span",{children:"Backpacks & Slings"}),
                categoryCounts.backpacks > 0 && t.jsxDEV("span",{className:\`text-[10px] px-1.5 py-0.2 rounded-full font-mono \${selectedCategory === "backpacks" ? "bg-white/20 text-white" : "bg-stone-100 text-stone-600"}\`,children:categoryCounts.backpacks})
              ]
            }),

            // Accessories Tab
            t.jsxDEV("button",{
              type:"button",
              onClick:()=>setSelectedCategory("accessories"),
              className:\`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer border \${selectedCategory === "accessories" ? "bg-stone-900 text-white border-stone-900 shadow-xs" : "bg-white text-stone-600 border-stone-200 hover:bg-stone-50"}\`,
              children:[
                t.jsxDEV(i7,{size:14}),
                t.jsxDEV("span",{children:"Straps & Accs"}),
                categoryCounts.accessories > 0 && t.jsxDEV("span",{className:\`text-[10px] px-1.5 py-0.2 rounded-full font-mono \${selectedCategory === "accessories" ? "bg-white/20 text-white" : "bg-stone-100 text-stone-600"}\`,children:categoryCounts.accessories})
              ]
            }),

            // In Stock Tab
            t.jsxDEV("button",{
              type:"button",
              onClick:()=>setSelectedCategory(c => c === "in_stock" ? "all" : "in_stock"),
              className:\`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer border \${selectedCategory === "in_stock" ? "bg-emerald-700 text-white border-emerald-700 shadow-xs" : "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100"}\`,
              children:[
                t.jsxDEV("span",{children:"✨"}),
                t.jsxDEV("span",{children:"In Stock"}),
                t.jsxDEV("span",{className:"text-[10px] px-1.5 py-0.2 rounded-full bg-emerald-900/20 font-mono",children:categoryCounts.in_stock})
              ]
            }),

            // Low Stock Tab
            categoryCounts.low_stock > 0 && t.jsxDEV("button",{
              type:"button",
              onClick:()=>setSelectedCategory(c => c === "low_stock" ? "all" : "low_stock"),
              className:\`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer border \${selectedCategory === "low_stock" ? "bg-amber-600 text-white border-amber-600 shadow-xs" : "bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100"}\`,
              children:[
                t.jsxDEV("span",{children:"⚡"}),
                t.jsxDEV("span",{children:"Low Stock"}),
                t.jsxDEV("span",{className:"text-[10px] px-1.5 py-0.2 rounded-full bg-amber-900/20 font-mono",children:categoryCounts.low_stock})
              ]
            })
          ]
        })
      ]}),

      // GRID-BASED PRODUCT CATALOG
      filteredInventory.length === 0 ? t.jsxDEV("div",{
        className:"p-12 text-center bg-white rounded-3xl border border-dashed border-stone-300 max-w-lg mx-auto",
        children:[
          t.jsxDEV("div",{className:"w-16 h-16 rounded-full bg-stone-100 text-stone-400 mx-auto flex items-center justify-center mb-3",children:t.jsxDEV($s,{size:28})}),
          t.jsxDEV("h3",{className:"font-serif font-bold text-base text-stone-800 mb-1",children:isStudioMode ? "No Ready Bags Found" : "No Market Targets Found"}),
          t.jsxDEV("p",{className:"text-xs text-stone-500 max-w-sm mx-auto mb-4",children:
            isStudioMode 
              ? "No ready-made bags currently match your filter in the studio inventory." 
              : "No specific bag targets are defined for this market event yet. Switch to Studio mode or assign bags in the Market Tracker."
          }),
          t.jsxDEV("div",{className:"flex justify-center gap-2",children:[
            !isStudioMode && t.jsxDEV("button",{
              type:"button",
              onClick:()=>N("studio_direct"),
              className:"px-4 py-2 rounded-xl bg-amber-700 text-white font-bold text-xs hover:bg-amber-800 cursor-pointer shadow-xs",
              children:"Switch to Studio Inventory"
            }),
            t.jsxDEV("button",{
              type:"button",
              onClick:()=>O(true),
              className:"px-4 py-2 rounded-xl bg-stone-900 text-white font-bold text-xs hover:bg-stone-800 cursor-pointer shadow-xs",
              children:"Ring Up Custom Sale"
            })
          ]})
        ]
      }) : t.jsxDEV("div",{
        className:"grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4",
        children:filteredInventory.map(item => {
          const inCart = cart.find(ci => ci.id === item.id);
          const cartQty = inCart ? inCart.quantity : 0;
          return t.jsxDEV("div",{
            key:item.id,
            className:\`group relative flex flex-col bg-white rounded-3xl border transition-all duration-200 overflow-hidden shadow-2xs hover:shadow-md \${cartQty > 0 ? "border-amber-400 ring-2 ring-amber-300/40" : "border-stone-200/80 hover:border-stone-300"}\`,
            children:[
              // Image Thumbnail / Monogram Box
              t.jsxDEV("div",{
                className:"relative aspect-4/3 w-full bg-stone-100 overflow-hidden flex items-center justify-center",
                children:[
                  item.imageUrl ? t.jsxDEV("img",{
                    src:item.imageUrl,
                    alt:item.name,
                    referrerPolicy:"no-referrer",
                    className:"w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  }) : t.jsxDEV("div",{
                    className:"w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-stone-100 to-stone-200 text-stone-400 p-2 text-center",
                    children:[
                      t.jsxDEV($s,{size:32,className:"mb-1 text-stone-400"}),
                      t.jsxDEV("span",{className:"text-[11px] font-bold text-stone-500 uppercase tracking-wider truncate max-w-full px-2",children:item.name.slice(0, 14)})
                    ]
                  }),

                  // Stock Badge Pill
                  t.jsxDEV("div",{
                    className:"absolute top-2.5 left-2.5",
                    children:t.jsxDEV("span",{
                      className:\`px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase backdrop-blur-md shadow-xs \${item.stock > 2 ? "bg-emerald-600/90 text-white" : item.stock > 0 ? "bg-amber-600/90 text-white animate-pulse" : "bg-stone-800/80 text-stone-200"}\`,
                      children:item.stock > 0 ? item.stock + " in stock" : "Craft Order"
                    })
                  }),

                  // Care QR Tag Button in corner
                  t.jsxDEV("button",{
                    type:"button",
                    onClick:(e)=>{
                      e.stopPropagation();
                      if(window.__openBagQR){
                        window.__openBagQR({id:item.id,name:item.name,price:item.price,colorway:item.colorway,imageUrl:item.imageUrl});
                      }
                    },
                    title:"Show Customer Care QR Tag",
                    className:"absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-stone-700 hover:text-stone-950 flex items-center justify-center shadow-md transition-transform active:scale-90 cursor-pointer backdrop-blur-xs",
                    children:t.jsxDEV(QrSvgIcon,{className:"w-4 h-4"})
                  })
                ]
              }),

              // Content Body
              t.jsxDEV("div",{
                className:"p-3.5 flex flex-col flex-1 justify-between",
                children:[
                  t.jsxDEV("div",{
                    className:"mb-3",
                    children:[
                      t.jsxDEV("h3",{
                        className:"font-serif font-bold text-sm text-stone-900 line-clamp-1 leading-snug group-hover:text-amber-800 transition-colors",
                        children:item.name
                      }),
                      t.jsxDEV("div",{
                        className:"flex items-center gap-1.5 mt-1",
                        children:[
                          t.jsxDEV("span",{className:"w-2 h-2 rounded-full bg-amber-600/70 shrink-0"}),
                          t.jsxDEV("span",{className:"text-[11px] text-stone-500 font-medium truncate",children:item.colorway || "Artisan Craft"})
                        ]
                      })
                    ]
                  }),

                  // Price Tag & Touch Actions
                  t.jsxDEV("div",{
                    className:"pt-2.5 border-t border-stone-100 flex items-center justify-between gap-2",
                    children:[
                      // Price
                      t.jsxDEV("div",{
                        children:[
                          t.jsxDEV("span",{className:"text-[10px] uppercase font-semibold text-stone-400 block -mb-0.5",children:"Retail"}),
                          t.jsxDEV("span",{className:"text-base font-serif font-bold text-stone-900 tracking-tight",children:"$" + (item.price || 65).toFixed(2)})
                        ]
                      }),

                      // Touch Ring-Up / Add Button
                      t.jsxDEV("div",{
                        className:"flex items-center gap-1",
                        children:[
                          // Fast 1-tap ring up
                          t.jsxDEV("button",{
                            type:"button",
                            onClick:()=>handleOpenCheckout(item),
                            className:"px-2.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold transition-all active:scale-95 cursor-pointer flex items-center gap-1",
                            title:"Ring Up This Item Immediately",
                            children:[t.jsxDEV(Ci,{size:13}),t.jsxDEV("span",{children:"Sell"})]
                          }),
                          // Add to multi-item cart
                          t.jsxDEV("button",{
                            type:"button",
                            onClick:()=>addToCart(item),
                            className:\`p-2 rounded-xl text-xs font-bold transition-all active:scale-90 cursor-pointer flex items-center justify-center \${cartQty > 0 ? "bg-amber-600 text-white shadow-xs" : "bg-stone-900 hover:bg-stone-800 text-white"}\`,
                            title:"Add to Cart",
                            children:cartQty > 0 ? t.jsxDEV("span",{className:"font-mono text-xs px-1",children:"+" + cartQty}) : t.jsxDEV(Aw,{size:15})
                          })
                        ]
                      })
                    ]
                  })
                ]
              })
            ]
          });
        })
      })
    ]}),

    // PERSISTENT FLOATING QUICK-CART BAR (Appears when cart has items)
    cart.length > 0 && t.jsxDEV("div",{
      className:"fixed bottom-5 left-4 right-4 max-w-xl mx-auto z-40 animate-slideUp",
      children:t.jsxDEV("div",{
        className:"p-3 sm:p-3.5 rounded-3xl bg-stone-900 text-white border border-stone-700 shadow-2xl flex items-center justify-between gap-3",
        children:[
          // Cart Info
          t.jsxDEV("div",{
            onClick:()=>setCartDrawerOpen(true),
            className:"flex items-center gap-3 cursor-pointer select-none",
            children:[
              t.jsxDEV("div",{
                className:"relative w-10 h-10 rounded-2xl bg-amber-500 text-stone-950 flex items-center justify-center font-bold shadow-sm",
                children:[
                  t.jsxDEV(Aw,{size:20}),
                  t.jsxDEV("span",{className:"absolute -top-1.5 -right-1.5 px-1.5 py-0.5 rounded-full bg-white text-stone-900 text-[10px] font-bold shadow-xs",children:cartItemCount})
                ]
              }),
              t.jsxDEV("div",{children:[
                t.jsxDEV("div",{className:"text-xs font-bold text-stone-300",children:cartItemCount + " items in register cart"}),
                t.jsxDEV("div",{className:"text-base font-serif font-bold text-white",children:"Total: $" + cartSubtotal.toFixed(2)})
              ]})
            ]
          }),

          // Action Buttons
          t.jsxDEV("div",{className:"flex items-center gap-2",children:[
            t.jsxDEV("button",{
              type:"button",
              onClick:()=>setCartDrawerOpen(true),
              className:"px-3 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-bold transition-all cursor-pointer",
              children:"Edit Cart"
            }),
            t.jsxDEV("button",{
              type:"button",
              onClick:()=>handleOpenCheckout("CART"),
              className:"px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold shadow-lg transition-all active:scale-95 cursor-pointer flex items-center gap-1.5",
              children:[
                t.jsxDEV("span",{children:"Checkout"}),
                t.jsxDEV("span",{className:"font-mono font-bold",children:"$" + cartSubtotal.toFixed(2)})
              ]
            })
          ]})
        ]
      })
    }),

    // CART DRAWER MODAL
    cartDrawerOpen && t.jsxDEV("div",{
      className:"fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-fadeIn",
      children:t.jsxDEV("div",{
        className:"w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-stone-200 overflow-hidden flex flex-col max-h-[85vh]",
        children:[
          // Drawer Header
          t.jsxDEV("div",{
            className:"px-6 py-4 border-b border-stone-200 flex items-center justify-between bg-stone-50",
            children:[
              t.jsxDEV("div",{className:"flex items-center gap-2",children:[
                t.jsxDEV(Aw,{size:20,className:"text-amber-700"}),
                t.jsxDEV("h3",{className:"font-serif font-bold text-base text-stone-900",children:"Active Register Cart (" + cartItemCount + " items)"})
              ]}),
              t.jsxDEV("button",{
                type:"button",
                onClick:()=>setCartDrawerOpen(false),
                className:"p-1.5 rounded-xl hover:bg-stone-200 text-stone-400 hover:text-stone-700 transition-colors cursor-pointer",
                children:t.jsxDEV(on,{size:18})
              })
            ]
          }),

          // Drawer List
          t.jsxDEV("div",{
            className:"p-6 overflow-y-auto divide-y divide-stone-100 flex-1",
            children:cart.map(item => t.jsxDEV("div",{
              key:item.id,
              className:"py-3.5 flex items-center justify-between gap-3",
              children:[
                t.jsxDEV("div",{className:"flex-1",children:[
                  t.jsxDEV("h4",{className:"font-bold text-sm text-stone-900",children:item.name}),
                  t.jsxDEV("span",{className:"text-xs text-stone-500",children:"$" + (item.price || 65).toFixed(2) + " each"})
                ]}),
                // Stepper
                t.jsxDEV("div",{className:"flex items-center gap-2",children:[
                  t.jsxDEV("button",{
                    type:"button",
                    onClick:()=>updateCartQuantity(item.id, -1),
                    className:"w-7 h-7 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 flex items-center justify-center font-bold text-xs cursor-pointer",
                    children:"-"
                  }),
                  t.jsxDEV("span",{className:"w-6 text-center font-bold text-sm text-stone-900 font-mono",children:item.quantity}),
                  t.jsxDEV("button",{
                    type:"button",
                    onClick:()=>updateCartQuantity(item.id, 1),
                    className:"w-7 h-7 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 flex items-center justify-center font-bold text-xs cursor-pointer",
                    children:"+"
                  })
                ]}),
                t.jsxDEV("span",{className:"font-serif font-bold text-sm text-stone-900 font-mono w-16 text-right",children:"$" + ((item.price || 65) * item.quantity).toFixed(2)})
              ]
            }))
          }),

          // Drawer Footer
          t.jsxDEV("div",{
            className:"p-6 bg-stone-50 border-t border-stone-200 flex flex-col gap-3",
            children:[
              t.jsxDEV("div",{className:"flex items-center justify-between text-base font-bold text-stone-900",children:[
                t.jsxDEV("span",{children:"Subtotal"}),
                t.jsxDEV("span",{className:"font-serif font-mono text-xl",children:"$" + cartSubtotal.toFixed(2)})
              ]}),
              t.jsxDEV("div",{className:"flex gap-2",children:[
                t.jsxDEV("button",{
                  type:"button",
                  onClick:()=>{setCart([]);setCartDrawerOpen(false);},
                  className:"flex-1 py-3 rounded-2xl bg-stone-200 hover:bg-stone-300 text-stone-700 font-bold text-xs transition-colors cursor-pointer",
                  children:"Clear Cart"
                }),
                t.jsxDEV("button",{
                  type:"button",
                  onClick:()=>{setCartDrawerOpen(false);handleOpenCheckout("CART");},
                  className:"flex-2 py-3 rounded-2xl bg-amber-700 hover:bg-amber-800 text-white font-bold text-sm shadow-md transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-1.5",
                  children:[t.jsxDEV(rn,{size:16}),t.jsxDEV("span",{children:"Checkout Cart ($" + cartSubtotal.toFixed(2) + ")"})]
                })
              ]})
            ]
          })
        ]
      })
    }),

    // TOUCH-FRIENDLY CHECKOUT MODAL
    activeCheckoutItem && t.jsxDEV("div",{
      className:"fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-xs animate-fadeIn",
      children:t.jsxDEV("div",{
        className:"w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-stone-200 overflow-hidden flex flex-col max-h-[92vh]",
        children:[
          // Modal Header
          t.jsxDEV("div",{
            className:"px-6 py-4 border-b border-stone-200 flex items-center justify-between bg-stone-50",
            children:[
              t.jsxDEV("div",{className:"flex items-center gap-2",children:[
                t.jsxDEV("div",{className:"w-8 h-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center font-bold",children:t.jsxDEV(Ci,{size:18})}),
                t.jsxDEV("div",{children:[
                  t.jsxDEV("h3",{className:"font-serif font-bold text-base text-stone-900",children:activeCheckoutItem === "CART" ? "Cart Checkout (" + cartItemCount + " items)" : "Ring Up: " + activeCheckoutItem.name}),
                  t.jsxDEV("p",{className:"text-xs text-stone-500",children:isStudioMode ? "Studio & Direct Transaction" : ((g && g.name) || "Market Sale")})
                ]})
              ]}),
              t.jsxDEV("button",{
                type:"button",
                onClick:()=>setActiveCheckoutItem(null),
                className:"p-1.5 rounded-xl hover:bg-stone-200 text-stone-400 hover:text-stone-700 transition-colors cursor-pointer",
                children:t.jsxDEV(on,{size:18})
              })
            ]
          }),

          // Modal Form Body
          t.jsxDEV("div",{
            className:"p-6 overflow-y-auto space-y-4 flex-1",
            children:[
              // Amount Summary Card
              t.jsxDEV("div",{
                className:"p-4 rounded-2xl bg-stone-900 text-white flex items-center justify-between",
                children:[
                  t.jsxDEV("div",{children:[
                    t.jsxDEV("span",{className:"text-xs text-stone-400 uppercase tracking-wider block font-semibold",children:"Total Due"}),
                    t.jsxDEV("div",{className:"text-2xl sm:text-3xl font-serif font-bold text-amber-400 font-mono",children:"$" + checkoutTotal.toFixed(2)})
                  ]}),
                  checkoutDiscount > 0 && t.jsxDEV("div",{className:"text-right text-xs",children:[
                    t.jsxDEV("span",{className:"text-stone-400 line-through block",children:"$" + checkoutSubtotal.toFixed(2)}),
                    t.jsxDEV("span",{className:"text-emerald-400 font-bold",children:"-$" + checkoutDiscount.toFixed(2) + " off"})
                  ]})
                ]
              }),

              // Quick Discounts
              t.jsxDEV("div",{
                className:"space-y-1.5",
                children:[
                  t.jsxDEV("label",{className:"text-xs font-bold text-stone-600 block uppercase tracking-wider",children:"Quick Discount:"}),
                  t.jsxDEV("div",{
                    className:"flex flex-wrap gap-2",
                    children:[
                      t.jsxDEV("button",{type:"button",onClick:()=>{setDiscountPercent(0);setDiscountAmount(0);},className:\`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-colors \${discountPercent === 0 && discountAmount === 0 ? "bg-stone-800 text-white border-stone-800" : "bg-stone-50 border-stone-200 text-stone-600"}\`,children:"None"}),
                      t.jsxDEV("button",{type:"button",onClick:()=>{setDiscountPercent(10);setDiscountAmount(0);},className:\`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-colors \${discountPercent === 10 ? "bg-stone-800 text-white border-stone-800" : "bg-stone-50 border-stone-200 text-stone-600"}\`,children:"10% Off"}),
                      t.jsxDEV("button",{type:"button",onClick:()=>{setDiscountPercent(15);setDiscountAmount(0);},className:\`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-colors \${discountPercent === 15 ? "bg-stone-800 text-white border-stone-800" : "bg-stone-50 border-stone-200 text-stone-600"}\`,children:"15% Off"}),
                      t.jsxDEV("button",{type:"button",onClick:()=>{setDiscountAmount(10);setDiscountPercent(0);},className:\`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-colors \${discountAmount === 10 ? "bg-stone-800 text-white border-stone-800" : "bg-stone-50 border-stone-200 text-stone-600"}\`,children:"-$10 Off"})
                    ]
                  })
                ]
              }),

              // Tender Type Selection (Large touch pads)
              t.jsxDEV("div",{
                className:"space-y-1.5",
                children:[
                  t.jsxDEV("label",{className:"text-xs font-bold text-stone-600 block uppercase tracking-wider",children:"Payment Tender:"}),
                  t.jsxDEV("div",{
                    className:"grid grid-cols-2 sm:grid-cols-4 gap-2",
                    children:[
                      // Square Tap
                      t.jsxDEV("button",{
                        type:"button",
                        onClick:()=>zt("SQUARE_TAP"),
                        className:\`p-3 rounded-2xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 \${wt === "SQUARE_TAP" ? "bg-purple-600 text-white border-purple-600 shadow-sm scale-[1.02]" : "bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100"}\`,
                        children:[
                          t.jsxDEV($1,{size:20}),
                          t.jsxDEV("span",{className:"text-xs font-bold",children:"Square Tap"})
                        ]
                      }),
                      // Cash
                      t.jsxDEV("button",{
                        type:"button",
                        onClick:()=>zt("CASH"),
                        className:\`p-3 rounded-2xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 \${wt === "CASH" ? "bg-emerald-700 text-white border-emerald-700 shadow-sm scale-[1.02]" : "bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100"}\`,
                        children:[
                          t.jsxDEV(mc,{size:20}),
                          t.jsxDEV("span",{className:"text-xs font-bold",children:"Cash"})
                        ]
                      }),
                      // Card / Other
                      t.jsxDEV("button",{
                        type:"button",
                        onClick:()=>zt("CARD"),
                        className:\`p-3 rounded-2xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 \${wt === "CARD" ? "bg-blue-600 text-white border-blue-600 shadow-sm scale-[1.02]" : "bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100"}\`,
                        children:[
                          t.jsxDEV(Rb,{size:20}),
                          t.jsxDEV("span",{className:"text-xs font-bold",children:"Card / Venmo"})
                        ]
                      }),
                      // In-Kind Donation
                      t.jsxDEV("button",{
                        type:"button",
                        onClick:()=>zt("DONATION"),
                        className:\`p-3 rounded-2xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 \${wt === "DONATION" ? "bg-rose-700 text-white border-rose-700 shadow-sm scale-[1.02]" : "bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100"}\`,
                        children:[
                          t.jsxDEV(i7,{size:20}),
                          t.jsxDEV("span",{className:"text-xs font-bold",children:"Donation Ticket"})
                        ]
                      })
                    ]
                  })
                ]
              }),

              // Cash Tender Calculator
              wt === "CASH" && t.jsxDEV("div",{
                className:"p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-200 space-y-2.5",
                children:[
                  t.jsxDEV("div",{className:"flex items-center justify-between",children:[
                    t.jsxDEV("span",{className:"text-xs font-bold text-emerald-900 uppercase tracking-wider",children:"Cash Given by Customer:"}),
                    t.jsxDEV("input",{
                      type:"number",
                      value:cashTendered,
                      onChange:(e)=>setCashTendered(e.target.value),
                      placeholder:checkoutTotal.toFixed(2),
                      className:"w-28 px-3 py-1.5 rounded-xl bg-white border border-emerald-300 font-mono font-bold text-sm text-right focus:outline-none"
                    })
                  ]}),
                  // Quick Bills
                  t.jsxDEV("div",{className:"flex flex-wrap gap-1.5",children:[
                    t.jsxDEV("button",{type:"button",onClick:()=>setCashTendered(String(Math.ceil(checkoutTotal))),className:"px-2.5 py-1 rounded-lg bg-emerald-200/80 hover:bg-emerald-300 text-emerald-900 font-bold text-xs cursor-pointer",children:"Exact ($" + Math.ceil(checkoutTotal) + ")"}),
                    t.jsxDEV("button",{type:"button",onClick:()=>setCashTendered("20"),className:"px-2.5 py-1 rounded-lg bg-emerald-200/80 hover:bg-emerald-300 text-emerald-900 font-bold text-xs cursor-pointer",children:"$20"}),
                    t.jsxDEV("button",{type:"button",onClick:()=>setCashTendered("40"),className:"px-2.5 py-1 rounded-lg bg-emerald-200/80 hover:bg-emerald-300 text-emerald-900 font-bold text-xs cursor-pointer",children:"$40"}),
                    t.jsxDEV("button",{type:"button",onClick:()=>setCashTendered("50"),className:"px-2.5 py-1 rounded-lg bg-emerald-200/80 hover:bg-emerald-300 text-emerald-900 font-bold text-xs cursor-pointer",children:"$50"}),
                    t.jsxDEV("button",{type:"button",onClick:()=>setCashTendered("100"),className:"px-2.5 py-1 rounded-lg bg-emerald-200/80 hover:bg-emerald-300 text-emerald-900 font-bold text-xs cursor-pointer",children:"$100"})
                  ]}),
                  // Change Display
                  cashGiven > 0 && t.jsxDEV("div",{
                    className:\`p-2 rounded-xl text-center font-bold text-sm \${cashGiven >= checkoutTotal ? "bg-emerald-600 text-white" : "bg-amber-200 text-amber-900"}\`,
                    children:cashGiven >= checkoutTotal ? "💵 Return Change: $" + changeDue.toFixed(2) : "Short by $" + (checkoutTotal - cashGiven).toFixed(2)
                  })
                ]
              }),

              // Customer Details for Receipt
              t.jsxDEV("div",{
                className:"grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1",
                children:[
                  t.jsxDEV("input",{
                    type:"text",
                    value:customerName,
                    onChange:(e)=>setCustomerName(e.target.value),
                    placeholder:wt === "DONATION" ? "Event / Winner / Organization Name" : "Customer Name (optional)",
                    className:"w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-medium focus:outline-none focus:border-amber-600"
                  }),
                  t.jsxDEV("input",{
                    type:"email",
                    value:customerEmail,
                    onChange:(e)=>setCustomerEmail(e.target.value),
                    placeholder:"Receipt Email (optional)",
                    className:"w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-medium focus:outline-none focus:border-amber-600"
                  })
                ]
              })
            ]
          }),

          // Modal Footer Actions
          t.jsxDEV("div",{
            className:"p-5 bg-stone-50 border-t border-stone-200 flex gap-2.5",
            children:[
              t.jsxDEV("button",{
                type:"button",
                onClick:()=>setActiveCheckoutItem(null),
                className:"flex-1 py-3 rounded-2xl bg-stone-200 hover:bg-stone-300 text-stone-700 font-bold text-xs transition-colors cursor-pointer",
                children:"Cancel"
              }),
              t.jsxDEV("button",{
                type:"button",
                disabled:isRecordingSale,
                onClick:handleExecuteSale,
                className:\`flex-2 py-3 rounded-2xl font-bold text-sm text-white shadow-lg transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-1.5 \${wt === "DONATION" ? "bg-rose-700 hover:bg-rose-800" : "bg-emerald-700 hover:bg-emerald-800"}\`,
                children:[
                  t.jsxDEV(rn,{size:18}),
                  t.jsxDEV("span",{children:isRecordingSale ? "Recording..." : (wt === "DONATION" ? "Record Tax Donation Ticket" : "Complete $" + checkoutTotal.toFixed(2) + " Sale")})
                ]
              })
            ]
          })
        ]
      })
    }),

    // CAMERA QR SCANNER MODAL
    isScannerOpen && t.jsxDEV(CameraQRScannerModal,{
      isOpen:isScannerOpen,
      onClose:()=>setIsScannerOpen(false),
      onScan:(scannedItem)=>{
        addToCart(scannedItem);
      },
      catalog:ft,
      allItems:allStudioItems
    }),

    // CUSTOM SALE MODAL (Manual commission/custom item)
    w && t.jsxDEV("div",{
      className:"fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn",
      children:t.jsxDEV("div",{
        className:"w-full max-w-md bg-white rounded-3xl shadow-2xl border border-stone-200 overflow-hidden flex flex-col",
        children:[
          t.jsxDEV("div",{className:"px-6 py-4 bg-stone-50 border-b border-stone-200 flex items-center justify-between",children:[
            t.jsxDEV("h3",{className:"font-serif font-bold text-base text-stone-900",children:"Quick Custom Sale"}),
            t.jsxDEV("button",{onClick:()=>O(false),className:"p-1 text-stone-400 hover:text-stone-600",children:t.jsxDEV(on,{size:18})})
          ]}),
          t.jsxDEV("div",{className:"p-6 space-y-3.5",children:[
            t.jsxDEV("div",{children:[
              t.jsxDEV("label",{className:"text-xs font-bold text-stone-600 block mb-1 uppercase tracking-wider",children:"Item Description"}),
              t.jsxDEV("input",{type:"text",value:T,onChange:(e)=>k(e.target.value),className:"w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-medium focus:outline-none focus:border-amber-600"})
            ]}),
            t.jsxDEV("div",{className:"grid grid-cols-2 gap-3",children:[
              t.jsxDEV("div",{children:[
                t.jsxDEV("label",{className:"text-xs font-bold text-stone-600 block mb-1 uppercase tracking-wider",children:"Amount ($)"}),
                t.jsxDEV("input",{type:"number",value:$,onChange:(e)=>P(Number(e.target.value)),className:"w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-bold font-mono focus:outline-none focus:border-amber-600"})
              ]}),
              t.jsxDEV("div",{children:[
                t.jsxDEV("label",{className:"text-xs font-bold text-stone-600 block mb-1 uppercase tracking-wider",children:"Quantity"}),
                t.jsxDEV("input",{type:"number",value:Lt,onChange:(e)=>Mt(Number(e.target.value)),className:"w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-bold font-mono focus:outline-none focus:border-amber-600"})
              ]})
            ]}),
            t.jsxDEV("div",{children:[
              t.jsxDEV("label",{className:"text-xs font-bold text-stone-600 block mb-1 uppercase tracking-wider",children:"Tender Method"}),
              t.jsxDEV("select",{value:wt,onChange:(e)=>zt(e.target.value),className:"w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-bold focus:outline-none focus:border-amber-600",children:[
                t.jsxDEV("option",{value:"SQUARE_TAP",children:"Square Tap (Reader)"}),
                t.jsxDEV("option",{value:"CASH",children:"Cash"}),
                t.jsxDEV("option",{value:"CARD",children:"Credit Card / Venmo"}),
                t.jsxDEV("option",{value:"DONATION",children:"In-Kind Donation / Prize Ticket"})
              ]})
            ]})
          ]}),
          t.jsxDEV("div",{className:"p-5 bg-stone-50 border-t border-stone-200 flex gap-2",children:[
            t.jsxDEV("button",{onClick:()=>O(false),className:"flex-1 py-2.5 rounded-xl bg-stone-200 text-stone-700 font-bold text-xs",children:"Cancel"}),
            t.jsxDEV("button",{
              onClick:()=>{
                addToCart({
                  id:"custom-" + Date.now(),
                  name:T || "Custom Item",
                  price:Number($) || 65,
                  quantity:Number(Lt) || 1,
                  colorway:"Custom",
                  stock:99
                });
                O(false);
              },
              className:"flex-2 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs shadow-sm",
              children:"Add Custom Item to Cart"
            })
          ]})
        ]
      })
    }),

    // DONATION TAX TICKET MODAL
    activeTaxTicket && C.createElement(DonationTicketModal,{
      ticket:activeTaxTicket,
      onClose:()=>setActiveTaxTicket(null)
    })
  ])}
`;

// Combine and inject into assets/index-DvHwwmCa.js
let bundle = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

const kpStart = bundle.indexOf("function KP(");
const kpEnd = bundle.indexOf("function Tse({", kpStart);

if (kpStart === -1 || kpEnd === -1) {
  console.error("Could not find KP boundaries in bundle!");
  process.exit(1);
}

const replacement = cameraScannerCode + "\n\n" + modernKP + "\n\n";
bundle = bundle.substring(0, kpStart) + replacement + bundle.substring(kpEnd);

fs.writeFileSync('assets/index-DvHwwmCa.js', bundle, 'utf8');
console.log("Successfully injected modern POS with Camera QR Scanner and Global Mode Switch!");
