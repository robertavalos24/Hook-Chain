function CameraQRScannerModal({ isOpen, onClose, onScan, catalog, allItems }) {
  if (!isOpen) return null;
  const videoRef = C.useRef(null);
  const streamRef = C.useRef(null);
  const animRef = C.useRef(null);
  const [hasPermission, setHasPermission] = C.useState(null);
  const [facingMode, setFacingMode] = C.useState("environment");
  const [torchOn, setTorchOn] = C.useState(false);
  const [torchAvailable, setTorchAvailable] = C.useState(false);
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
        message: "Added Tag: " + fallbackItem.name + " ($" + fallbackItem.price.toFixed(2) + ")"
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

                  // Scanning beam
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
                t.jsxDEV("p", { className: "text-xs text-stone-400 mb-4 max-w-xs", children: "Please check your browser camera permission or use the quick tag buttons below." }),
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
                    type: "button",
                    onClick: () => handleDecodedString(it.name),
                    className: "px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-[11px] font-medium text-stone-200 border border-stone-700 flex items-center gap-1 transition-colors cursor-pointer",
                    children: [
                      t.jsxDEV("span", { children: "🏷️" }),
                      t.jsxDEV("span", { className: "truncate max-w-[120px]", children: it.name }),
                      t.jsxDEV("span", { className: "text-amber-400 font-bold", children: "$" + (it.price || 65) })
                    ]
                  }, it.id))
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
