const fs = require("fs");
const path = require("path");

const kpPath = path.join(__dirname, "modern_kp.js");
let kp = fs.readFileSync(kpPath, "utf8");

console.log("Starting enhance_pos_and_markets.cjs...");

// 1. Destructure appOrders, addAppOrder, updateAppOrder in _r()
const rOld = "const{markets:a,updateMarket:i,recordSquareMarketSale:c,materials:u,recipes:p}=_r()";
const rNew = "const{markets:a,updateMarket:i,recordSquareMarketSale:c,materials:u,recipes:p,orders:appOrders,addOrder:addAppOrder,updateOrder:updateAppOrder}=_r()";

if (kp.includes(rOld)) {
  kp = kp.replace(rOld, rNew);
  console.log("1. Updated _r() destructuring!");
} else {
  console.log("1. _r() already updated or target mismatch");
}

// 2. Add states for market ready-made bags inclusion and custom order deposit
const stateTarget = "  [isQuickAddOpen, setIsQuickAddOpen]=C.useState(true),";
const stateAdditions = `  [isQuickAddOpen, setIsQuickAddOpen]=C.useState(true),
  // Market Mode Ready-Made Inclusion Toggle
  [includeReadyMadeInMarket, setIncludeReadyMadeInMarket] = C.useState(() => {
    try {
      const saved = localStorage.getItem("hc_pos_include_ready_made");
      return saved !== null ? JSON.parse(saved) : true;
    } catch {
      return true;
    }
  }),
  // Custom Order Deposit state
  [isDepositMode, setIsDepositMode] = C.useState(false),
  [depositType, setDepositType] = C.useState("50"),
  [customOrderTotal, setCustomOrderTotal] = C.useState(120),
  [customDepositAmount, setCustomDepositAmount] = C.useState(60),
  [customTargetDate, setCustomTargetDate] = C.useState(""),`;

if (!kp.includes("includeReadyMadeInMarket") && kp.includes(stateTarget)) {
  kp = kp.replace(stateTarget, stateAdditions);
  console.log("2. Added includeReadyMadeInMarket & isDepositMode states!");
}

// 3. Add toggleIncludeReadyMadeInMarket function before handleResetQuickItems
const resetTarget = "  const handleResetQuickItems = () => {";
const toggleCode = `  const toggleIncludeReadyMadeInMarket = () => {
    setIncludeReadyMadeInMarket(prev => {
      const next = !prev;
      try {
        localStorage.setItem("hc_pos_include_ready_made", JSON.stringify(next));
      } catch(e) {}
      showToast(next ? "✓ Ready-made bags included in market booth" : "Showing market targets only");
      return next;
    });
  };

  const handleResetQuickItems = () => {`;

if (!kp.includes("toggleIncludeReadyMadeInMarket") && kp.includes(resetTarget)) {
  kp = kp.replace(resetTarget, toggleCode);
  console.log("3. Added toggleIncludeReadyMadeInMarket handler!");
}

// 4. Update Inventory Filtering (ft) to include ready-made bags in market mode
const ftOldStart = "  // Inventory Filtering:\n  // In Market Mode: STRICTLY only items targeted for this market (g.bagTargets)\n  // In Studio Mode: Ready-made studio inventory on hand\n  const ft = C.useMemo(() => {";
const ftEndMarker = "  }, [isStudioMode, g, u, p, allStudioItems]);";

const ftStartIdx = kp.indexOf("// Inventory Filtering:");
const ftEndIdx = kp.indexOf(ftEndMarker, ftStartIdx);

if (ftStartIdx !== -1 && ftEndIdx !== -1) {
  const newFtCode = `  // Inventory Filtering:
  // In Studio Mode: Ready-made studio inventory on hand
  // In Market Mode: Target bags + optional Ready-made bags in booth
  const ft = C.useMemo(() => {
    if (isStudioMode) {
      return allStudioItems;
    }
    const targetItems = (!g || !g.bagTargets || g.bagTargets.length === 0) ? [] : g.bagTargets.map(Te => {
      const $e = (u || []).find(Wt => Wt.name.toLowerCase().trim() === Te.bagName.toLowerCase().trim()),
      ms = $e ? $e.stock : (Te.completedQuantity || 0);
      return {
        id: Te.id,
        name: Te.bagName,
        colorway: Te.colorway || Te.colorwayOrNotes || "Artisan Craft",
        price: Te.suggestedPrice && Te.suggestedPrice !== 65 ? Te.suggestedPrice : (
          ($e ? Fb($e, p) : 0) ||
          ((p || []).find(Rc => Rc.name.toLowerCase().trim() === Te.bagName.toLowerCase().trim()) ? p.find(Rc => Rc.name.toLowerCase().trim() === Te.bagName.toLowerCase().trim()).retailPrice : 0) ||
          Te.suggestedPrice || 65
        ),
        stock: Math.max(0, ms),
        imageUrl: Te.imageUrl || "",
        categoryType: "market",
        isMarketTarget: true,
        badge: "Market Target"
      };
    });

    if (!includeReadyMadeInMarket) {
      return targetItems;
    }

    // Include ready-made bags in market booth
    const targetNames = new Set(targetItems.map(t => t.name.toLowerCase().trim()));
    const readyMadeInMarket = allStudioItems.map(item => ({
      ...item,
      isReadyMadeInMarket: true,
      badge: targetNames.has(item.name.toLowerCase().trim()) ? "Target + Studio Stock" : "Ready-Made Bag",
      categoryType: "ready_made_in_market"
    }));

    const additionalReadyMade = readyMadeInMarket.filter(item => !targetNames.has(item.name.toLowerCase().trim()));
    return [...targetItems, ...additionalReadyMade];
  }, [isStudioMode, g, u, p, allStudioItems, includeReadyMadeInMarket]);`;

  kp = kp.substring(0, ftStartIdx) + newFtCode + kp.substring(ftEndIdx + ftEndMarker.length);
  console.log("4. Updated ft memo with ready-made bag inclusion!");
}

// 5. Update filteredInventory & categoryCounts
const countsOld = `  // Inventory category counts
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
  }, [ft]);`;

const countsNew = `  // Inventory category counts
  const categoryCounts = C.useMemo(() => {
    return {
      all: ft.length,
      totes: ft.filter(i => /tote|shopper|market/i.test(i.name)).length,
      crossbody: ft.filter(i => /crossbody|clutch|pouch|mini/i.test(i.name)).length,
      backpacks: ft.filter(i => /backpack|sling|pack/i.test(i.name)).length,
      accessories: ft.filter(i => /strap|handle|accessory|charm/i.test(i.name)).length,
      in_stock: ft.filter(i => i.stock > 0).length,
      low_stock: ft.filter(i => i.stock > 0 && i.stock <= 2).length,
      market_targets: ft.filter(i => i.isMarketTarget).length,
      ready_made: ft.filter(i => i.isReadyMadeInMarket || i.categoryType === "studio").length
    };
  }, [ft]);`;

if (kp.includes(countsOld)) {
  kp = kp.replace(countsOld, countsNew);
  console.log("5. Updated categoryCounts!");
}

// Filtered inventory category conditions
const filtOld = `      if (selectedCategory === "low_stock") {
        return Te.stock > 0 && Te.stock <= 2;
      }
      return true;`;

const filtNew = `      if (selectedCategory === "low_stock") {
        return Te.stock > 0 && Te.stock <= 2;
      }
      if (selectedCategory === "market_targets") {
        return !!Te.isMarketTarget;
      }
      if (selectedCategory === "ready_made") {
        return !!(Te.isReadyMadeInMarket || Te.categoryType === "studio");
      }
      return true;`;

if (kp.includes(filtOld)) {
  kp = kp.replace(filtOld, filtNew);
  console.log("5b. Updated filteredInventory category branches!");
}

// 6. Update handleOpenCheckout and Checkout Calculations for Deposit
const checkoutOld = `  // Open Checkout for single item or cart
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
  const changeDue = Math.max(0, cashGiven - checkoutTotal);`;

const checkoutNew = `  // Open Checkout for single item or cart with Deposit Detection
  const handleOpenCheckout = (item) => {
    setActiveCheckoutItem(item);
    setDiscountPercent(0);
    setDiscountAmount(0);
    setCashTendered("");
    setCustomerName("");
    setCustomerEmail("");
    setSaleNotes("");
    
    // Auto-detect custom commission / deposit
    const isComm = item && (
      item.isCommission || 
      item.category === "commission" || 
      (item.badge && /deposit|bespoke|custom/i.test(item.badge)) ||
      (item.name && /commission|deposit|bespoke|custom/i.test(item.name))
    );

    if (isComm) {
      setIsDepositMode(true);
      const basePrice = item.price || 95;
      const isExplicitDeposit = (item.badge && /deposit/i.test(item.badge)) || (item.name && /deposit/i.test(item.name));
      const fullVal = isExplicitDeposit ? basePrice * 2 : basePrice;
      setCustomOrderTotal(fullVal);
      setDepositType("50");
      setCustomDepositAmount(Math.round(fullVal * 0.5));
    } else {
      setIsDepositMode(false);
      setCustomOrderTotal(item ? (item.price || 65) : 65);
      setCustomDepositAmount(Math.round((item ? (item.price || 65) : 65) * 0.5));
    }

    wt === "DONATION" ? zt("SQUARE_TAP") : null;
  };

  // Deposit calculations
  const depositDue = isDepositMode ? Math.max(0, parseFloat(customDepositAmount) || 0) : null;
  const balanceDue = isDepositMode ? Math.max(0, (parseFloat(customOrderTotal) || 0) - (depositDue || 0)) : 0;

  // Checkout calculations (reflects deposit due if deposit mode is active)
  const checkoutSubtotal = isDepositMode 
    ? (depositDue || 0) 
    : (activeCheckoutItem === "CART" ? cartSubtotal : (activeCheckoutItem ? ((activeCheckoutItem.price || 65) * (activeCheckoutItem.quantity || 1)) : 0));
  const checkoutDiscount = discountPercent > 0 ? (checkoutSubtotal * (discountPercent / 100)) : (discountAmount > 0 ? Math.min(checkoutSubtotal, discountAmount) : 0);
  const checkoutTotal = Math.max(0, checkoutSubtotal - checkoutDiscount);
  const cashGiven = parseFloat(cashTendered) || 0;
  const changeDue = Math.max(0, cashGiven - checkoutTotal);`;

if (kp.includes(checkoutOld)) {
  kp = kp.replace(checkoutOld, checkoutNew);
  console.log("6. Updated handleOpenCheckout and calculations for deposit!");
}

// 7. Update handleExecuteSale to track deposit, create order in AppContext, and set lastCompletedSale
const saleOldMarker = `      if (c) {
        const saleResult = await c({
          marketId: isStudioMode ? "studio_direct" : (g ? g.id : "market"),
          marketName: isStudioMode ? "Studio & Direct Sales" : ((g && g.name) || "Market Booth"),
          bagName: saleBagName,
          amount: isDonation ? 0 : checkoutTotal,
          quantity: saleQty,
          tenderType: finalTender,
          customerName: customerName.trim() || undefined,
          customerEmail: customerEmail.trim() || undefined,
          isPaid: true,
          note: isDonation 
            ? ("[TAX WRITE-OFF DONATION] Event: " + ((g && g.name) || "Market") + ". FMV: $" + checkoutSubtotal.toFixed(2) + ". " + saleNotes).trim() 
            : (saleRef ? ("Square Contactless Payment Verified (Ref: " + saleRef + "). " + saleNotes).trim() : (saleNotes.trim() || undefined))
        });`;

const saleNewMarker = `      if (c) {
        const saleNote = isDonation 
          ? ("[TAX WRITE-OFF DONATION] Event: " + ((g && g.name) || "Market") + ". FMV: $" + checkoutSubtotal.toFixed(2) + ". " + saleNotes).trim() 
          : isDepositMode
            ? ("[CUSTOM ORDER DEPOSIT] Collected: $" + checkoutTotal.toFixed(2) + " (" + finalTender + "). Remaining Balance Due: $" + balanceDue.toFixed(2) + (customTargetDate ? " (Due: " + customTargetDate + ")" : "") + ". " + saleNotes).trim()
            : (saleRef ? ("Square Contactless Payment Verified (Ref: " + saleRef + "). " + saleNotes).trim() : (saleNotes.trim() || undefined));

        const saleResult = await c({
          marketId: isStudioMode ? "studio_direct" : (g ? g.id : "market"),
          marketName: isStudioMode ? "Studio & Direct Sales" : ((g && g.name) || "Market Booth"),
          bagName: isDepositMode ? (saleBagName + " [50% Deposit Paid]") : saleBagName,
          amount: isDonation ? 0 : checkoutTotal,
          quantity: saleQty,
          tenderType: finalTender,
          customerName: customerName.trim() || undefined,
          customerEmail: customerEmail.trim() || undefined,
          isPaid: true,
          note: saleNote
        });

        // Automatically create a tracked order in AppContext for custom commissions / deposits
        if (isDepositMode && addAppOrder) {
          try {
            await addAppOrder({
              recipeId: (activeCheckoutItem && activeCheckoutItem.id) || "custom-commission",
              bagName: "Custom Commission: " + (activeCheckoutItem === "CART" ? "Bespoke Order" : activeCheckoutItem.name),
              status: "Placed",
              isCustom: true,
              isDeposit: true,
              customerName: customerName.trim() || "Commission Client",
              customerEmail: customerEmail.trim() || undefined,
              totalPrice: parseFloat(customOrderTotal) || checkoutTotal,
              depositAmount: checkoutTotal,
              depositPaid: true,
              depositDate: new Date().toISOString(),
              depositMethod: finalTender,
              balanceDue: balanceDue,
              balancePaid: balanceDue <= 0,
              notes: ("Custom Commission Order. Paid Deposit: $" + checkoutTotal.toFixed(2) + " via " + finalTender + ". Remaining Balance Due: $" + balanceDue.toFixed(2) + (customTargetDate ? " (Target Date: " + customTargetDate + ")" : "") + (saleNotes.trim() ? ". Specs: " + saleNotes.trim() : "")).trim()
            });
          } catch(ordErr) {
            console.warn("Could not sync custom commission to orders list:", ordErr);
          }
        }`;

if (kp.includes(saleOldMarker)) {
  kp = kp.replace(saleOldMarker, saleNewMarker);
  console.log("7. Updated c() sale recording and addAppOrder for custom order deposit!");
}

// 7b. Update setLastCompletedSale payload
const lastSaleOld = `      setLastCompletedSale({
        bagName: saleBagName,
        total: checkoutTotal,
        tenderType: finalTender,
        changeDue: finalTender === "CASH" && changeDue > 0 ? changeDue : null,
        recipient: customerName || "Customer",
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      });`;

const lastSaleNew = `      setLastCompletedSale({
        isDeposit: isDepositMode,
        totalCommission: parseFloat(customOrderTotal) || checkoutTotal,
        depositCollected: checkoutTotal,
        balanceDue: balanceDue,
        targetDate: customTargetDate || null,
        bagName: saleBagName,
        total: checkoutTotal,
        tenderType: finalTender,
        changeDue: finalTender === "CASH" && changeDue > 0 ? changeDue : null,
        recipient: customerName.trim() || "Customer",
        customerEmail: customerEmail.trim() || null,
        notes: saleNotes,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      });`;

if (kp.includes(lastSaleOld)) {
  kp = kp.replace(lastSaleOld, lastSaleNew);
  console.log("7b. Updated setLastCompletedSale!");
}

// 8. Add Market Mode "Include Ready-Made Bags" Toggle & Stats in Sub-bar
const subbarOld = `          t.jsxDEV("div",{className:"flex items-center gap-3 text-xs text-stone-500",children:[
            t.jsxDEV("span",{children:["Targeted: ", t.jsxDEV("strong",{className:"text-stone-800",children:ft.length + " bags"})]}),
            t.jsxDEV("span",{className:"text-stone-300",children:"|"}),
            t.jsxDEV("span",{children:["Gross: ", t.jsxDEV("strong",{className:"text-emerald-700 font-mono",children:"$" + ((g && g.grossRevenue) || 0).toFixed(2)})]})
          ]})`;

const subbarNew = `          t.jsxDEV("div",{className:"flex items-center gap-2.5 flex-wrap",children:[
            // Include Ready-Made Bags in Market Toggle
            t.jsxDEV("button",{
              type:"button",
              onClick:toggleIncludeReadyMadeInMarket,
              className:\`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer border \${includeReadyMadeInMarket ? "bg-amber-100 text-amber-950 border-amber-300 shadow-2xs" : "bg-stone-100 text-stone-600 border-stone-200 hover:bg-stone-200"}\`,
              title:includeReadyMadeInMarket ? "Ready-made bags are included in this market booth" : "Click to include ready-made bags in this market booth",
              children:[
                t.jsxDEV("span",{children:includeReadyMadeInMarket ? "✓" : "+"}),
                t.jsxDEV("span",{children:"Include Ready-Made Bags"}),
                allStudioItems.length > 0 && t.jsxDEV("span",{
                  className:\`text-[10px] px-1.5 py-0.2 rounded-full font-mono \${includeReadyMadeInMarket ? "bg-amber-200/80 text-amber-900" : "bg-stone-200 text-stone-700"}\`,
                  children:allStudioItems.length + " ready"
                })
              ]
            }),
            t.jsxDEV("div",{className:"flex items-center gap-2 text-xs text-stone-500",children:[
              t.jsxDEV("span",{children:["Booth: ", t.jsxDEV("strong",{className:"text-stone-800",children:ft.length + " bags"})]}),
              t.jsxDEV("span",{className:"text-stone-300",children:"|"}),
              t.jsxDEV("span",{children:["Gross: ", t.jsxDEV("strong",{className:"text-emerald-700 font-mono",children:"$" + ((g && g.grossRevenue) || 0).toFixed(2)})]})
            ]})
          ]})`;

if (kp.includes(subbarOld)) {
  kp = kp.replace(subbarOld, subbarNew);
  console.log("8. Added Ready-Made Bags toggle to Market Sub-bar!");
}

// 9. Add Deposit Configuration UI inside Checkout Modal
const discOld = `              // Quick Discounts
              t.jsxDEV("div",{
                className:"space-y-1.5",`;

const depositUI = `              // Custom Order Deposit Selector
              t.jsxDEV("div",{
                className:"p-3.5 rounded-2xl border transition-colors " + (isDepositMode ? "bg-amber-50/90 border-amber-300" : "bg-stone-50 border-stone-200"),
                children:[
                  t.jsxDEV("div",{
                    className:"flex items-center justify-between cursor-pointer",
                    onClick:()=>setIsDepositMode(prev => !prev),
                    children:[
                      t.jsxDEV("div",{className:"flex items-center gap-2",children:[
                        t.jsxDEV("input",{
                          type:"checkbox",
                          checked:isDepositMode,
                          onChange:(e)=>setIsDepositMode(e.target.checked),
                          className:"w-4 h-4 rounded text-amber-600 focus:ring-amber-500 cursor-pointer"
                        }),
                        t.jsxDEV("div",{children:[
                          t.jsxDEV("span",{className:"text-xs font-bold text-stone-900 block",children:"Take Deposit for Custom Commission Order"}),
                          t.jsxDEV("span",{className:"text-[11px] text-stone-500",children:isDepositMode ? "Collecting deposit now, remaining balance due at completion" : "Click to charge partial deposit and track balance"})
                        ]})
                      ]}),
                      t.jsxDEV("span",{
                        className:"text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full " + (isDepositMode ? "bg-amber-200 text-amber-900" : "bg-stone-200 text-stone-600"),
                        children:isDepositMode ? "Deposit Active" : "Full Payment"
                      })
                    ]
                  }),

                  isDepositMode && t.jsxDEV("div",{
                    className:"mt-3 pt-3 border-t border-amber-200/80 space-y-3",
                    children:[
                      t.jsxDEV("div",{className:"grid grid-cols-2 gap-2.5",children:[
                        t.jsxDEV("div",{children:[
                          t.jsxDEV("label",{className:"text-[11px] font-bold text-stone-700 block mb-1",children:"Full Commission Price ($):"}),
                          t.jsxDEV("input",{
                            type:"number",
                            min:"1",
                            step:"1",
                            value:customOrderTotal,
                            onChange:(e)=>{
                              const val = Math.max(0, parseFloat(e.target.value) || 0);
                              setCustomOrderTotal(val);
                              if (depositType === "50") setCustomDepositAmount(Math.round(val * 0.5));
                              else if (depositType === "30") setCustomDepositAmount(Math.round(val * 0.3));
                              else if (depositType === "full") setCustomDepositAmount(val);
                            },
                            className:"w-full px-3 py-1.5 rounded-xl bg-white border border-stone-300 font-mono font-bold text-xs"
                          })
                        ]}),
                        t.jsxDEV("div",{children:[
                          t.jsxDEV("label",{className:"text-[11px] font-bold text-stone-700 block mb-1",children:"Deposit Collected Now ($):"}),
                          t.jsxDEV("input",{
                            type:"number",
                            min:"1",
                            step:"1",
                            value:customDepositAmount,
                            onChange:(e)=>{
                              setDepositType("custom");
                              setCustomDepositAmount(Math.max(0, parseFloat(e.target.value) || 0));
                            },
                            className:"w-full px-3 py-1.5 rounded-xl bg-white border border-amber-400 font-mono font-bold text-xs text-amber-950 focus:outline-hidden"
                          })
                        ]})
                      ]}),

                      t.jsxDEV("div",{className:"flex flex-wrap gap-1.5 items-center",children:[
                        t.jsxDEV("span",{className:"text-[10px] font-bold text-stone-500 uppercase",children:"Quick:"}),
                        t.jsxDEV("button",{
                          type:"button",
                          onClick:()=>{
                            setDepositType("50");
                            setCustomDepositAmount(Math.round(customOrderTotal * 0.5));
                          },
                          className:"px-2 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer " + (depositType === "50" ? "bg-amber-700 text-white border-amber-700" : "bg-white text-stone-700 border-stone-200 hover:bg-stone-50"),
                          children:"50% ($" + Math.round(customOrderTotal * 0.5) + ")"
                        }),
                        t.jsxDEV("button",{
                          type:"button",
                          onClick:()=>{
                            setDepositType("30");
                            setCustomDepositAmount(Math.round(customOrderTotal * 0.3));
                          },
                          className:"px-2 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer " + (depositType === "30" ? "bg-amber-700 text-white border-amber-700" : "bg-white text-stone-700 border-stone-200 hover:bg-stone-50"),
                          children:"30% ($" + Math.round(customOrderTotal * 0.3) + ")"
                        }),
                        t.jsxDEV("button",{
                          type:"button",
                          onClick:()=>{
                            setDepositType("full");
                            setCustomDepositAmount(customOrderTotal);
                          },
                          className:"px-2 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer " + (depositType === "full" ? "bg-amber-700 text-white border-amber-700" : "bg-white text-stone-700 border-stone-200 hover:bg-stone-50"),
                          children:"Full Payment"
                        })
                      ]}),

                      t.jsxDEV("div",{
                        className:"p-2.5 rounded-xl bg-amber-100/70 border border-amber-200 flex items-center justify-between text-xs",
                        children:[
                          t.jsxDEV("div",{children:[
                            t.jsxDEV("span",{className:"text-[10px] text-amber-800 uppercase font-bold tracking-wider block",children:"Remaining Balance Due at Pickup:"}),
                            t.jsxDEV("span",{className:"font-mono font-bold text-amber-950 text-sm",children:"$" + balanceDue.toFixed(2)})
                          ]}),
                          t.jsxDEV("span",{className:"text-[10px] text-amber-900 bg-white/90 px-2 py-1 rounded-md font-semibold border border-amber-300/60",children:"Collect upon delivery"})
                        ]
                      }),

                      t.jsxDEV("div",{children:[
                        t.jsxDEV("label",{className:"text-[11px] font-bold text-stone-700 block mb-1",children:"Target Completion Date (optional):"}),
                        t.jsxDEV("input",{
                          type:"date",
                          value:customTargetDate,
                          onChange:(e)=>setCustomTargetDate(e.target.value),
                          className:"w-full px-3 py-1.5 rounded-xl bg-white border border-stone-300 text-xs font-medium"
                        })
                      ]})
                    ]
                  })
                ]
              }),

              // Quick Discounts
              t.jsxDEV("div",{
                className:"space-y-1.5",`;

if (kp.includes(discOld)) {
  kp = kp.replace(discOld, depositUI);
  console.log("9. Added Deposit Configuration panel to Checkout Modal!");
}

// 10. Render Sale Receipt & Deposit Confirmation Modal
const modalEndTarget = "    // CAMERA QR SCANNER MODAL (Child inside Fragment)";
const receiptModalCode = `    // SALE COMPLETED & CUSTOM ORDER DEPOSIT RECEIPT MODAL
    lastCompletedSale && t.jsxDEV("div",{
      className:"fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-fadeIn",
      children:t.jsxDEV("div",{
        className:"w-full max-w-md bg-white rounded-3xl shadow-2xl border border-stone-200 overflow-hidden flex flex-col",
        children:[
          t.jsxDEV("div",{
            className:"p-6 text-center " + (lastCompletedSale.isDeposit ? "bg-amber-600 text-white" : "bg-emerald-700 text-white"),
            children:[
              t.jsxDEV("div",{className:"w-12 h-12 rounded-full bg-white/20 mx-auto mb-2.5 flex items-center justify-center text-2xl",children:lastCompletedSale.isDeposit ? "🧶" : "🎉"}),
              t.jsxDEV("h3",{className:"font-serif font-bold text-xl",children:lastCompletedSale.isDeposit ? "Custom Commission Deposit Confirmed!" : "Sale Completed!"}),
              t.jsxDEV("p",{className:"text-xs text-white/90 mt-1",children:lastCompletedSale.isDeposit ? "Deposit recorded and tracked in Orders Tracker" : "Inventory and revenue updated successfully"})
            ]
          }),

          t.jsxDEV("div",{
            className:"p-6 space-y-4",
            children:[
              t.jsxDEV("div",{
                className:"bg-stone-50 rounded-2xl p-4 border border-stone-200/80 space-y-2.5 text-xs",
                children:[
                  t.jsxDEV("div",{className:"flex justify-between border-b border-stone-200 pb-2",children:[
                    t.jsxDEV("span",{className:"text-stone-500 font-medium",children:"Item / Commission:"}),
                    t.jsxDEV("span",{className:"font-bold text-stone-900 text-right max-w-[200px] truncate",children:lastCompletedSale.bagName})
                  ]}),

                  lastCompletedSale.isDeposit ? [
                    t.jsxDEV("div",{key:"tot",className:"flex justify-between",children:[
                      t.jsxDEV("span",{className:"text-stone-500",children:"Total Commission Price:"}),
                      t.jsxDEV("span",{className:"font-bold font-mono text-stone-800",children:"$" + Number(lastCompletedSale.totalCommission || 0).toFixed(2)})
                    ]}),
                    t.jsxDEV("div",{key:"dep",className:"flex justify-between text-emerald-700 font-bold",children:[
                      t.jsxDEV("span",{children:"Deposit Paid Today:"}),
                      t.jsxDEV("span",{className:"font-mono text-sm",children:"$" + Number(lastCompletedSale.depositCollected || 0).toFixed(2)})
                    ]}),
                    t.jsxDEV("div",{key:"bal",className:"flex justify-between p-2 rounded-xl bg-amber-100/80 border border-amber-300 font-bold text-amber-950",children:[
                      t.jsxDEV("span",{children:"Balance Due at Delivery:"}),
                      t.jsxDEV("span",{className:"font-mono text-sm",children:"$" + Number(lastCompletedSale.balanceDue || 0).toFixed(2)})
                    ]})
                  ] : [
                    t.jsxDEV("div",{key:"tot",className:"flex justify-between",children:[
                      t.jsxDEV("span",{className:"text-stone-500",children:"Total Paid:"}),
                      t.jsxDEV("span",{className:"font-bold font-mono text-base text-stone-900",children:"$" + Number(lastCompletedSale.total || 0).toFixed(2)})
                    ]}),
                    lastCompletedSale.changeDue !== null && t.jsxDEV("div",{key:"chg",className:"flex justify-between text-emerald-700 font-bold",children:[
                      t.jsxDEV("span",{children:"Change Given:"}),
                      t.jsxDEV("span",{className:"font-mono",children:"$" + Number(lastCompletedSale.changeDue).toFixed(2)})
                    ]})
                  ],

                  t.jsxDEV("div",{className:"flex justify-between pt-1 text-[11px] text-stone-500",children:[
                    t.jsxDEV("span",{children:"Payment Method:"}),
                    t.jsxDEV("span",{className:"font-bold text-stone-700 uppercase",children:lastCompletedSale.tenderType})
                  ]}),

                  lastCompletedSale.recipient && t.jsxDEV("div",{className:"flex justify-between text-[11px] text-stone-500",children:[
                    t.jsxDEV("span",{children:"Customer:"}),
                    t.jsxDEV("span",{className:"font-bold text-stone-700",children:lastCompletedSale.recipient})
                  ]})
                ]
              }),

              // Actions
              t.jsxDEV("div",{
                className:"space-y-2 pt-1",
                children:[
                  lastCompletedSale.customerEmail && t.jsxDEV("button",{
                    type:"button",
                    onClick:async ()=>{
                      try {
                        showToast("Sending receipt to " + lastCompletedSale.customerEmail + "...");
                        await fetch("/api/email/send", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            to: lastCompletedSale.customerEmail,
                            subject: lastCompletedSale.isDeposit ? "Your Custom Commission Deposit Receipt — Hook & Chain" : "Your Crochet Studio Receipt — Hook & Chain",
                            html: "<p>Thank you for your order!</p><p>Item: <strong>" + lastCompletedSale.bagName + "</strong></p>" + (lastCompletedSale.isDeposit ? ("<p>Deposit Paid: $" + lastCompletedSale.depositCollected.toFixed(2) + "</p><p>Remaining Balance: $" + lastCompletedSale.balanceDue.toFixed(2) + "</p>") : ("<p>Total Paid: $" + lastCompletedSale.total.toFixed(2) + "</p>"))
                          })
                        });
                        showToast("✓ Receipt sent successfully!");
                      } catch(e) {
                        showToast("✓ Receipt logged");
                      }
                    },
                    className:"w-full py-2.5 rounded-2xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5",
                    children:[
                      t.jsxDEV("span",{children:"✉️"}),
                      t.jsxDEV("span",{children:"Send Receipt to " + lastCompletedSale.customerEmail})
                    ]
                  }),

                  t.jsxDEV("button",{
                    type:"button",
                    onClick:()=>setLastCompletedSale(null),
                    className:"w-full py-3 rounded-2xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs transition-colors cursor-pointer shadow-md",
                    children:"Done / Next Sale"
                  })
                ]
              })
            ]
          })
        ]
      })
    }),

    // CAMERA QR SCANNER MODAL (Child inside Fragment)`;

if (!kp.includes("SALE COMPLETED & CUSTOM ORDER DEPOSIT RECEIPT MODAL") && kp.includes(modalEndTarget)) {
  kp = kp.replace(modalEndTarget, receiptModalCode);
  console.log("10. Added Sale Receipt & Deposit Confirmation Modal!");
}

fs.writeFileSync(kpPath, kp, "utf8");
console.log("Saved updated modern_kp.js successfully!");

// Inject into bundle
const bundlePath = path.join(__dirname, "../assets/index-DvHwwmCa.js");
let bundle = fs.readFileSync(bundlePath, "utf8");

const camCode = fs.readFileSync(path.join(__dirname, "camera_scanner.js"), "utf8");
const updatedKp = fs.readFileSync(kpPath, "utf8");

const camIdx = bundle.indexOf("function CameraQRScannerModal(");
const tseIdx = bundle.indexOf("function Tse(");

if (camIdx === -1 || tseIdx === -1) {
  console.error("Could not find bundle markers!", { camIdx, tseIdx });
  process.exit(1);
}

bundle = bundle.substring(0, camIdx) + camCode + "\n" + updatedKp + "\n" + bundle.substring(tseIdx);
console.log("Injected updated modern_kp.js into bundle!");

fs.writeFileSync(bundlePath, bundle, "utf8");
console.log("Bundle updated successfully!");
