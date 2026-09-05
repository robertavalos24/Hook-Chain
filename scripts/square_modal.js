function SquarePaymentModal({
  isOpen,
  onClose,
  onConfirm,
  items,
  total,
  customerName,
  setCustomerName,
  customerEmail,
  setCustomerEmail,
  marketName,
  isStudioMode,
  isRecording
}) {
  if (!isOpen) return null;

  const [loading, setLoading] = C.useState(true);
  const [squareData, setSquareData] = C.useState(null);
  const [error, setError] = C.useState(null);
  const [activeTab, setActiveTab] = C.useState("qr"); // "qr", "reader", "link"
  const [confirmed, setConfirmed] = C.useState(false);

  // Initialize Square link on mount / open
  C.useEffect(() => {
    let isCancelled = false;
    setLoading(true);
    setError(null);
    setConfirmed(false);

    const itemsPayload = items && items.length > 0 
      ? items.map(it => ({ name: it.name, price: it.price || 65, quantity: it.quantity || 1 }))
      : [{ name: "Handcrafted Market Bag", price: total, quantity: 1 }];

    fetch("/api/square/create-checkout-link", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: itemsPayload,
        customerName: customerName ? customerName.trim() : undefined,
        customerEmail: customerEmail ? customerEmail.trim() : undefined,
        totalAmount: total
      })
    })
      .then(async (res) => {
        const d = await res.json();
        if (!res.ok) {
          throw new Error(d.error || "Could not initialize Square checkout link.");
        }
        return d;
      })
      .then((data) => {
        if (!isCancelled) {
          setSquareData(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!isCancelled) {
          console.warn("Square checkout initialization error:", err);
          setError(err.message || "Failed to initialize Square Checkout.");
          setLoading(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [total]);

  const handleFinalizePayment = async () => {
    if (isRecording || confirmed) return;
    setConfirmed(true);
    try {
      await onConfirm({
        tenderType: "SQUARE_TAP",
        squareOrderId: squareData?.orderId || `sq_tx_${Date.now()}`,
        squareUrl: squareData?.url,
        qrCode: squareData?.qrCode
      });
    } catch(err) {
      setConfirmed(false);
    }
  };

  return t.jsxDEV("div", {
    className: "fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-stone-900/80 backdrop-blur-xs animate-fadeIn",
    children: t.jsxDEV("div", {
      className: "w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-stone-200 overflow-hidden flex flex-col max-h-[92vh]",
      children: [
        // Modal Header
        t.jsxDEV("div", {
          className: "px-5 sm:px-6 py-4 bg-stone-900 text-white flex items-center justify-between border-b border-stone-800",
          children: [
            t.jsxDEV("div", {
              className: "flex items-center gap-3",
              children: [
                t.jsxDEV("div", {
                  className: "w-10 h-10 rounded-2xl bg-purple-600 flex items-center justify-center text-white font-bold text-lg shadow-sm",
                  children: t.jsxDEV($1, { size: 22 })
                }),
                t.jsxDEV("div", {
                  children: [
                    t.jsxDEV("div", {
                      className: "flex items-center gap-2",
                      children: [
                        t.jsxDEV("h3", {
                          className: "font-serif font-bold text-base text-white tracking-tight",
                          children: "Square POS Terminal"
                        }),
                        t.jsxDEV("span", {
                          className: "text-[10px] px-2 py-0.5 rounded-full font-sans font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30",
                          children: "Live Production"
                        })
                      ]
                    }),
                    t.jsxDEV("p", {
                      className: "text-[11px] text-stone-400",
                      children: (isStudioMode ? "Studio & Direct Sales" : (marketName || "Market Booth")) + " • Contactless & QR Pay"
                    })
                  ]
                })
              ]
            }),
            t.jsxDEV("button", {
              type: "button",
              onClick: onClose,
              disabled: isRecording,
              className: "p-2 rounded-xl text-stone-400 hover:text-white hover:bg-stone-800 transition-colors cursor-pointer",
              title: "Cancel and close",
              children: t.jsxDEV(on, { size: 20 })
            })
          ]
        }),

        // Modal Body
        t.jsxDEV("div", {
          className: "p-5 sm:p-6 overflow-y-auto space-y-4 text-stone-900",
          children: [
            // Amount Due Box
            t.jsxDEV("div", {
              className: "p-4 rounded-2xl bg-stone-50 border border-stone-200 flex items-center justify-between gap-3",
              children: [
                t.jsxDEV("div", {
                  children: [
                    t.jsxDEV("span", {
                      className: "text-[11px] font-bold text-stone-500 uppercase tracking-wider block",
                      children: "Total Due for Square"
                    }),
                    t.jsxDEV("span", {
                      className: "text-xs font-bold text-stone-800",
                      children: items && items.length > 0 
                        ? items.map(i => i.name + " (x" + (i.quantity || 1) + ")").join(", ")
                        : "Custom Sale Item"
                    })
                  ]
                }),
                t.jsxDEV("div", {
                  className: "text-right",
                  children: t.jsxDEV("span", {
                    className: "text-3xl font-black font-mono text-stone-950 tracking-tight",
                    children: "$" + total.toFixed(2)
                  })
                })
              ]
            }),

            // Loading state
            loading && t.jsxDEV("div", {
              className: "py-10 text-center space-y-3",
              children: [
                t.jsxDEV("div", {
                  className: "w-10 h-10 mx-auto border-3 border-purple-600 border-t-transparent rounded-full animate-spin"
                }),
                t.jsxDEV("p", {
                  className: "text-xs font-bold text-stone-700",
                  children: "Connecting to Square & Preparing Terminal..."
                })
              ]
            }),

            // Error notice with fallback
            error && !loading && t.jsxDEV("div", {
              className: "p-3.5 rounded-2xl bg-rose-50 border border-rose-200 space-y-2",
              children: [
                t.jsxDEV("div", {
                  className: "flex items-center gap-2 text-xs font-bold text-rose-800",
                  children: [
                    t.jsxDEV("span", { children: "⚠️" }),
                    t.jsxDEV("span", { children: "Square Connection Notice" })
                  ]
                }),
                t.jsxDEV("p", {
                  className: "text-xs text-rose-700",
                  children: error
                }),
                t.jsxDEV("p", {
                  className: "text-[11px] text-stone-600",
                  children: "You can still authorize the sale if payment was taken directly on your physical Square Reader device."
                })
              ]
            }),

            // Payment View (Loaded)
            !loading && t.jsxDEV("div", {
              className: "space-y-4",
              children: [
                // Payment Mode Selection Tabs
                t.jsxDEV("div", {
                  className: "grid grid-cols-3 gap-1.5 p-1 bg-stone-100 rounded-2xl border border-stone-200",
                  children: [
                    t.jsxDEV("button", {
                      type: "button",
                      onClick: () => setActiveTab("qr"),
                      style: activeTab === "qr" ? { backgroundColor: '#ffffff', color: '#1c1917' } : { color: '#57534e' },
                      className: `py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${activeTab === "qr" ? "shadow-xs" : "hover:text-stone-900"}`,
                      children: [
                        t.jsxDEV("span", { children: "📱" }),
                        t.jsxDEV("span", { children: "Scan QR" })
                      ]
                    }),
                    t.jsxDEV("button", {
                      type: "button",
                      onClick: () => setActiveTab("reader"),
                      style: activeTab === "reader" ? { backgroundColor: '#ffffff', color: '#1c1917' } : { color: '#57534e' },
                      className: `py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${activeTab === "reader" ? "shadow-xs" : "hover:text-stone-900"}`,
                      children: [
                        t.jsxDEV("span", { children: "💳" }),
                        t.jsxDEV("span", { children: "Tap Reader" })
                      ]
                    }),
                    t.jsxDEV("button", {
                      type: "button",
                      onClick: () => setActiveTab("link"),
                      style: activeTab === "link" ? { backgroundColor: '#ffffff', color: '#1c1917' } : { color: '#57534e' },
                      className: `py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${activeTab === "link" ? "shadow-xs" : "hover:text-stone-900"}`,
                      children: [
                        t.jsxDEV("span", { children: "🌐" }),
                        t.jsxDEV("span", { children: "Square Link" })
                      ]
                    })
                  ]
                }),

                // Tab 1: QR Code
                activeTab === "qr" && t.jsxDEV("div", {
                  className: "p-4 rounded-2xl bg-purple-50/60 border border-purple-200 text-center space-y-3",
                  children: [
                    t.jsxDEV("p", {
                      className: "text-xs font-bold text-purple-950",
                      children: "Customer: Scan QR Code with Phone Camera"
                    }),
                    squareData && squareData.qrCode ? t.jsxDEV("div", {
                      className: "inline-block p-2 bg-white rounded-2xl border border-purple-200 shadow-sm",
                      children: t.jsxDEV("img", {
                        src: squareData.qrCode,
                        alt: "Square Payment QR Code",
                        className: "w-44 h-44 sm:w-48 sm:h-48 mx-auto rounded-xl object-contain"
                      })
                    }) : t.jsxDEV("div", {
                      className: "w-44 h-44 mx-auto rounded-xl bg-purple-100 flex items-center justify-center text-xs text-purple-800 font-bold",
                      children: "Generating QR..."
                    }),
                    t.jsxDEV("p", {
                      className: "text-[11px] text-stone-600 max-w-xs mx-auto leading-relaxed",
                      children: "Accepts Apple Pay, Google Pay, Cash App Pay, or Card directly on Square's hosted checkout page."
                    })
                  ]
                }),

                // Tab 2: Contactless Reader
                activeTab === "reader" && t.jsxDEV("div", {
                  className: "p-6 rounded-2xl bg-stone-50 border border-stone-200 text-center space-y-4",
                  children: [
                    t.jsxDEV("div", {
                      className: "w-16 h-16 mx-auto rounded-full bg-purple-100 text-purple-700 flex items-center justify-center animate-pulse",
                      children: t.jsxDEV(Rb, { size: 30 })
                    }),
                    t.jsxDEV("div", {
                      children: [
                        t.jsxDEV("h4", {
                          className: "text-sm font-bold text-stone-900",
                          children: "Ready for Contactless Tap / Insert"
                        }),
                        t.jsxDEV("p", {
                          className: "text-xs text-stone-500 mt-1",
                          children: "Tap phone (Apple Pay / Google Pay) or insert chip on your Square Reader."
                        })
                      ]
                    }),
                    t.jsxDEV("div", {
                      className: "inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-bold",
                      children: [
                        t.jsxDEV("span", { className: "w-2 h-2 rounded-full bg-emerald-600 animate-pulse" }),
                        "Square Terminal Listener Ready"
                      ]
                    })
                  ]
                }),

                // Tab 3: Square Online Link
                activeTab === "link" && t.jsxDEV("div", {
                  className: "p-5 rounded-2xl bg-stone-50 border border-stone-200 space-y-3",
                  children: [
                    t.jsxDEV("div", {
                      className: "text-xs font-bold text-stone-800",
                      children: "Official Square Payment Page:"
                    }),
                    t.jsxDEV("input", {
                      type: "text",
                      readOnly: true,
                      value: squareData?.url || "Generating payment link...",
                      className: "w-full px-3 py-2 rounded-xl bg-white border border-stone-300 text-xs font-mono text-stone-700 select-all"
                    }),
                    squareData?.url && t.jsxDEV("button", {
                      type: "button",
                      onClick: () => window.open(squareData.url, "_blank"),
                      className: "w-full py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs shadow-xs transition-all cursor-pointer flex items-center justify-center gap-1.5",
                      children: [
                        t.jsxDEV("span", { children: "Launch Square Checkout in New Window" }),
                        t.jsxDEV("span", { children: "↗" })
                      ]
                    })
                  ]
                }),

                // Customer Receipt Info
                t.jsxDEV("div", {
                  className: "p-3.5 rounded-2xl bg-stone-50 border border-stone-200 space-y-2",
                  children: [
                    t.jsxDEV("div", {
                      className: "text-[11px] font-bold text-stone-600 uppercase tracking-wider",
                      children: "Receipt Recipient (Optional):"
                    }),
                    t.jsxDEV("div", {
                      className: "grid grid-cols-1 sm:grid-cols-2 gap-2",
                      children: [
                        t.jsxDEV("input", {
                          type: "text",
                          value: customerName || "",
                          onChange: (e) => setCustomerName(e.target.value),
                          placeholder: "Customer Name",
                          className: "px-3 py-1.5 rounded-xl bg-white border border-stone-200 text-xs font-medium text-stone-900 focus:outline-none focus:border-purple-600"
                        }),
                        t.jsxDEV("input", {
                          type: "email",
                          value: customerEmail || "",
                          onChange: (e) => setCustomerEmail(e.target.value),
                          placeholder: "Receipt Email",
                          className: "px-3 py-1.5 rounded-xl bg-white border border-stone-200 text-xs font-medium text-stone-900 focus:outline-none focus:border-purple-600"
                        })
                      ]
                    }),
                    t.jsxDEV("p", {
                      className: "text-[10px] text-stone-500",
                      children: "ℹ️ Receipts and owner sale notifications will ONLY be sent after you confirm payment below."
                    })
                  ]
                }),

                // Safety Callout Banner
                t.jsxDEV("div", {
                  className: "p-3 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-2.5",
                  children: [
                    t.jsxDEV("span", { className: "text-amber-700 text-sm", children: "🛡️" }),
                    t.jsxDEV("p", {
                      className: "text-[11px] text-amber-900 leading-relaxed",
                      children: "If the customer changes their mind or payment fails, simply click 'Cancel Sale'. No order will be recorded, inventory will remain intact, and no emails will be sent."
                    })
                  ]
                })
              ]
            })
          ]
        }),

        // Modal Footer
        t.jsxDEV("div", {
          className: "p-4 sm:p-5 bg-stone-50 border-t border-stone-200 flex items-center gap-2.5",
          children: [
            t.jsxDEV("button", {
              type: "button",
              onClick: onClose,
              disabled: isRecording,
              className: "flex-1 py-3.5 rounded-2xl bg-stone-200 hover:bg-stone-300 text-stone-800 font-bold text-xs transition-colors cursor-pointer border border-stone-300",
              children: "Cancel Sale (No Payment)"
            }),
            t.jsxDEV("button", {
              type: "button",
              disabled: isRecording || confirmed,
              onClick: handleFinalizePayment,
              className: "flex-2 py-3.5 rounded-2xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-sm shadow-lg transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50",
              children: [
                t.jsxDEV(rn, { size: 18 }),
                t.jsxDEV("span", {
                  children: isRecording || confirmed
                    ? "Finalizing Sale..."
                    : "✓ Payment Received — Finalize $" + total.toFixed(2)
                })
              ]
            })
          ]
        })
      ]
    })
  });
}
