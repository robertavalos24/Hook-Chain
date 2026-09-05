function KP({onExit:s,onNavigate:e,selectedMarketId:n}){
  const{markets:a,updateMarket:i,recordSquareMarketSale:c,materials:u,recipes:p,orders:appOrders,addOrder:addAppOrder,updateOrder:updateAppOrder}=_r(),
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
  [lastCompletedSale, setLastCompletedSale]=C.useState(null),
  [isSquareModalOpen, setIsSquareModalOpen]=C.useState(false),
  [isQuickAddOpen, setIsQuickAddOpen]=C.useState(true),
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
  [customTargetDate, setCustomTargetDate] = C.useState(""),
  [quickAddFilter, setQuickAddFilter]=C.useState("all"),
  [isQuickAddEditModalOpen, setIsQuickAddEditModalOpen]=C.useState(false),
  [editingSlot, setEditingSlot]=C.useState(null),
  [editingForm, setEditingForm]=C.useState({
    id: "",
    name: "",
    price: 65,
    category: "commission",
    badge: "Bespoke",
    iconEmoji: "🧶",
    description: ""
  });

  // Default crochet studio items & bespoke commission slots
  const DEFAULT_QUICK_ADD_ITEMS = [
    // Custom Commission Slots
    {
      id: "quick-comm-chunky-tote",
      name: "Custom Crochet Tote Slot",
      category: "commission",
      price: 95,
      badge: "Bespoke",
      colorway: "Custom Bespoke Order",
      iconEmoji: "🧶",
      description: "Handcrafted chunky yarn custom tote",
      isCommission: true
    },
    {
      id: "quick-comm-deposit",
      name: "Commission 50% Deposit",
      category: "commission",
      price: 45,
      badge: "Deposit",
      colorway: "Order Retainer",
      iconEmoji: "🔖",
      description: "Custom project retainer deposit",
      isCommission: true
    },
    {
      id: "quick-comm-crossbody",
      name: "Custom Crossbody Bag",
      category: "commission",
      price: 75,
      badge: "Custom",
      colorway: "Chunky Crochet Bag",
      iconEmoji: "🪡",
      description: "Bespoke crossbody or shoulder bag",
      isCommission: true
    },
    {
      id: "quick-comm-yarn-upgrade",
      name: "Chunky Yarn Upgrade",
      category: "commission",
      price: 20,
      badge: "Upgrade",
      colorway: "Specialty Yarn",
      iconEmoji: "✨",
      description: "Specialty chenille / wool blend yarn",
      isCommission: true
    },
    // Common Ready Items & Accessories
    {
      id: "quick-ready-tote",
      name: "Chunky Crochet Tote",
      category: "items",
      price: 65,
      badge: "Staple",
      colorway: "Studio Staple",
      iconEmoji: "👜",
      description: "Flagship chunky crochet tote",
      isCommission: false
    },
    {
      id: "quick-chain-strap",
      name: "Acrylic Chain Strap",
      category: "items",
      price: 22,
      badge: "Accessory",
      colorway: "Tortoise / Chunky Chain",
      iconEmoji: "⛓️",
      description: "Clip-on chunky bag chain",
      isCommission: false
    },
    {
      id: "quick-crochet-charm",
      name: "Yarn Charm / Keychain",
      category: "items",
      price: 12,
      badge: "Charm",
      colorway: "Hand-tied Flower / Tassel",
      iconEmoji: "🌸",
      description: "Crochet flower or tassel charm",
      isCommission: false
    },
    {
      id: "quick-care-kit",
      name: "Crochet Care Kit",
      category: "items",
      price: 15,
      badge: "Care",
      colorway: "Mesh Bag & Wool Wash",
      iconEmoji: "🧼",
      description: "Gentle wash & maintenance set",
      isCommission: false
    }
  ];

  // Persistent list in localStorage
  const [quickAddItems, setQuickAddItems] = C.useState(() => {
    try {
      const saved = localStorage.getItem("hc_quick_add_items");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch(e) {
      console.warn("Could not load quick add items:", e);
    }
    return DEFAULT_QUICK_ADD_ITEMS;
  });

  const saveQuickAddList = (list) => {
    setQuickAddItems(list);
    try {
      localStorage.setItem("hc_quick_add_items", JSON.stringify(list));
    } catch(e) {
      console.error("Save quick add error:", e);
    }
  };

  const handleDeleteQuickItem = (itemId) => {
    const updated = quickAddItems.filter(i => i.id !== itemId);
    saveQuickAddList(updated);
    showToast("✓ Removed slot from Quick Add");
  };

  const handleOpenEditSlot = (item = null) => {
    if (item) {
      setEditingSlot(item.id);
      setEditingForm({
        id: item.id,
        name: item.name,
        price: item.price,
        category: item.category || "commission",
        badge: item.badge || (item.isCommission ? "Bespoke" : "Staple"),
        iconEmoji: item.iconEmoji || (item.isCommission ? "🧶" : "👜"),
        description: item.description || ""
      });
    } else {
      setEditingSlot("NEW");
      setEditingForm({
        id: "",
        name: "",
        price: 50,
        category: "commission",
        badge: "Custom",
        iconEmoji: "🧶",
        description: ""
      });
    }
  };

  const handleSaveSlotForm = () => {
    if (!editingForm.name || !editingForm.name.trim()) {
      showToast("Please enter an item or slot name");
      return;
    }
    const price = Math.max(0, parseFloat(editingForm.price) || 0);
    const isComm = editingForm.category === "commission";

    if (editingSlot === "NEW" || !editingForm.id) {
      const newSlot = {
        id: "quick-" + Date.now(),
        name: editingForm.name.trim(),
        price: price,
        category: editingForm.category,
        badge: editingForm.badge.trim() || (isComm ? "Custom" : "Item"),
        colorway: isComm ? "Custom Bespoke Order" : "Studio Staple",
        iconEmoji: editingForm.iconEmoji || (isComm ? "🧶" : "👜"),
        description: editingForm.description.trim(),
        isCommission: isComm
      };
      saveQuickAddList([...quickAddItems, newSlot]);
      showToast("✓ Added slot: " + newSlot.name);
    } else {
      const updated = quickAddItems.map(i => i.id === editingForm.id ? {
        ...i,
        name: editingForm.name.trim(),
        price: price,
        category: editingForm.category,
        badge: editingForm.badge.trim() || (isComm ? "Custom" : "Item"),
        iconEmoji: editingForm.iconEmoji || (isComm ? "🧶" : "👜"),
        description: editingForm.description.trim(),
        isCommission: isComm
      } : i);
      saveQuickAddList(updated);
      showToast("✓ Updated " + editingForm.name);
    }
    setEditingSlot(null);
  };

  const toggleIncludeReadyMadeInMarket = () => {
    setIncludeReadyMadeInMarket(prev => {
      const next = !prev;
      try {
        localStorage.setItem("hc_pos_include_ready_made", JSON.stringify(next));
      } catch(e) {}
      showToast(next ? "✓ Ready-made bags included in market booth" : "Showing market targets only");
      return next;
    });
  };

  const handleResetQuickItems = () => {
    saveQuickAddList(DEFAULT_QUICK_ADD_ITEMS);
    showToast("✓ Reset to default crochet studio slots");
    setEditingSlot(null);
  };

  const handleOpenCustomCommission = (presetTitle = "Custom Bespoke Commission", presetPrice = 100) => {
    k(presetTitle);
    P(presetPrice);
    Mt(1);
    O(true);
  };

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
  }, [isStudioMode, g, u, p, allStudioItems, includeReadyMadeInMarket]);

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
      if (selectedCategory === "market_targets") {
        return !!Te.isMarketTarget;
      }
      if (selectedCategory === "ready_made") {
        return !!(Te.isReadyMadeInMarket || Te.categoryType === "studio");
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
      market_targets: ft.filter(i => i.isMarketTarget).length,
      ready_made: ft.filter(i => i.isReadyMadeInMarket || i.categoryType === "studio").length
    };
  }, [ft]);

  // Cart Totals
  const cartItemCount = C.useMemo(() => cart.reduce((acc, it) => acc + it.quantity, 0), [cart]);
  const cartSubtotal = C.useMemo(() => cart.reduce((acc, it) => acc + ((it.price || 65) * it.quantity), 0), [cart]);

  // Open Checkout for single item or cart with Deposit Detection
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
  const changeDue = Math.max(0, cashGiven - checkoutTotal);

  // Complete Sale
  const handleExecuteSale = async (squareDetails) => {
    if (!activeCheckoutItem || isRecordingSale) return;
    setIsRecordingSale(true);

    try {
      const isCart = activeCheckoutItem === "CART";
      const saleBagName = isCart 
        ? cart.map(c => c.name + " (x" + c.quantity + ")").join(", ") 
        : activeCheckoutItem.name;
      const saleQty = isCart ? cartItemCount : (activeCheckoutItem.quantity || 1);
      const isDonation = wt === "DONATION";
      const finalTender = (squareDetails && squareDetails.tenderType) || wt;
      const saleRef = squareDetails && squareDetails.squareOrderId ? squareDetails.squareOrderId : undefined;

      if (c) {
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
        }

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
      });

      setActiveCheckoutItem(null);
      showToast("🎉 Sale recorded: $" + checkoutTotal.toFixed(2) + " (" + finalTender + ")");
    } catch(err) {
      console.error("Sale record error:", err);
      showToast("⚠️ Could not record sale. Please verify network.");
    } finally {
      setIsRecordingSale(false);
    }
  };

  return C.createElement(C.Fragment,null,t.jsxDEV("div",{className:`min-h-screen transition-colors duration-200 ${B?"bg-amber-50/60 text-stone-950 font-sans":"bg-[#f8f7f5] text-stone-900 font-sans"}`,children:[
    // POS HEADER
    t.jsxDEV("header",{className:`sticky top-0 z-30 backdrop-blur-md border-b ${B?"bg-white/95 border-stone-300 shadow-sm":"bg-white/90 border-stone-200 shadow-2xs"}`,children:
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
                  style: isStudioMode 
                    ? { backgroundColor: '#fef3c7', color: '#78350f', borderColor: '#fcd34d' } 
                    : { backgroundColor: '#d1fae5', color: '#064e3b', borderColor: '#6ee7b7' },
                  className:"inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider border",
                  children:[
                    t.jsxDEV("span",{
                      style: { backgroundColor: isStudioMode ? '#d97706' : '#059669' },
                      className:`w-1.5 h-1.5 rounded-full ${isStudioMode ? "" : "animate-pulse"}`
                    }),
                    t.jsxDEV("span",{
                      style: { color: isStudioMode ? '#78350f' : '#064e3b' },
                      children: isStudioMode ? "Studio & Direct POS" : "Live Market Register"
                    })
                  ]
                })
              ]}),
              t.jsxDEV("p",{
                style: { color: '#44403c' },
                className:"text-xs font-medium",
                children:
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
                  style: !isStudioMode 
                    ? { backgroundColor: '#065f46', color: '#ffffff', borderColor: '#047857' } 
                    : { backgroundColor: '#f5f5f4', color: '#1c1917', borderColor: '#d6d3d1' },
                  className:`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 border ${!isStudioMode ? "shadow-xs scale-[1.02]" : "hover:bg-stone-200/70"}`,
                  children:[
                    t.jsxDEV("span",{className:"text-sm",children:"🎪"}),
                    t.jsxDEV("span",{className:"font-bold tracking-tight",style:{color:!isStudioMode?'#ffffff':'#1c1917'},children:"Market Mode"})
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
                  style: isStudioMode 
                    ? { backgroundColor: '#92400e', color: '#ffffff', borderColor: '#b45309' } 
                    : { backgroundColor: '#f5f5f4', color: '#1c1917', borderColor: '#d6d3d1' },
                  className:`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 border ${isStudioMode ? "shadow-xs scale-[1.02]" : "hover:bg-stone-200/70"}`,
                  children:[
                    t.jsxDEV("span",{className:"text-sm",children:"✨"}),
                    t.jsxDEV("span",{className:"font-bold tracking-tight",style:{color:isStudioMode?'#ffffff':'#1c1917'},children:"Studio / Direct"})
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
              className:`p-2.5 rounded-2xl border transition-all cursor-pointer shadow-2xs ${B?"bg-amber-200 text-amber-950 border-amber-400":"bg-stone-50 hover:bg-stone-100 text-stone-600 border-stone-200"}`,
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
              children:a.map(m => t.jsxDEV("option",{value:m.id,children:[m.name + " (" + (m.location || "Booth") + ")"]},m.id))
            })
          ]}),
          t.jsxDEV("div",{className:"flex items-center gap-2.5 flex-wrap",children:[
            // Include Ready-Made Bags in Market Toggle
            t.jsxDEV("button",{
              type:"button",
              onClick:toggleIncludeReadyMadeInMarket,
              className:`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer border ${includeReadyMadeInMarket ? "bg-amber-100 text-amber-950 border-amber-300 shadow-2xs" : "bg-stone-100 text-stone-600 border-stone-200 hover:bg-stone-200"}`,
              title:includeReadyMadeInMarket ? "Ready-made bags are included in this market booth" : "Click to include ready-made bags in this market booth",
              children:[
                t.jsxDEV("span",{children:includeReadyMadeInMarket ? "✓" : "+"}),
                t.jsxDEV("span",{children:"Include Ready-Made Bags"}),
                allStudioItems.length > 0 && t.jsxDEV("span",{
                  className:`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${includeReadyMadeInMarket ? "bg-amber-200/80 text-amber-900" : "bg-stone-200 text-stone-700"}`,
                  children:allStudioItems.length + " ready"
                })
              ]
            }),
            t.jsxDEV("div",{className:"flex items-center gap-2 text-xs text-stone-500",children:[
              t.jsxDEV("span",{children:["Booth: ", t.jsxDEV("strong",{className:"text-stone-800",children:ft.length + " bags"})]}),
              t.jsxDEV("span",{className:"text-stone-300",children:"|"}),
              t.jsxDEV("span",{children:["Gross: ", t.jsxDEV("strong",{className:"text-emerald-700 font-mono",children:"$" + ((g && g.grossRevenue) || 0).toFixed(2)})]})
            ]})
          ]})
        ]
      }),

      // QUICK ADD & COMMISSION SLOTS SECTION
      t.jsxDEV("div",{
        className:`mb-6 rounded-3xl border transition-all duration-200 overflow-hidden shadow-2xs ${B ? "bg-amber-100/50 border-amber-400" : "bg-white border-stone-200/90"}`,
        children:[
          // Header Bar
          t.jsxDEV("div",{
            className:`px-4 sm:px-5 py-3 border-b flex flex-wrap items-center justify-between gap-2.5 ${B ? "bg-amber-200/60 border-amber-300" : "bg-stone-50/90 border-stone-200"}`,
            children:[
              t.jsxDEV("div",{className:"flex items-center gap-2.5",children:[
                t.jsxDEV("div",{
                  className:"w-7 h-7 rounded-xl bg-amber-500/10 text-amber-800 flex items-center justify-center font-bold text-xs border border-amber-500/20",
                  children:t.jsxDEV(Ci,{size:15,className:"text-amber-700"})
                }),
                t.jsxDEV("div",{children:[
                  t.jsxDEV("div",{className:"flex items-center gap-2",children:[
                    t.jsxDEV("h3",{className:"font-serif font-bold text-sm sm:text-base text-stone-900 leading-tight",children:"Quick Add & Commission Slots"}),
                    t.jsxDEV("span",{className:"px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-900 border border-amber-300 hidden sm:inline-block",children:"1-Tap Register"})
                  ]}),
                  t.jsxDEV("p",{className:"text-[11px] text-stone-500 leading-normal",children:"One-tap additions • Editable slots & custom amounts"})
                ]})
              ]}),

              // Controls & Filter Tabs
              t.jsxDEV("div",{className:"flex items-center gap-1.5 sm:gap-2 flex-wrap",children:[
                // Filter Pills
                t.jsxDEV("div",{className:"flex items-center bg-stone-100/90 p-0.5 rounded-xl border border-stone-200 text-[11px] font-bold",children:[
                  t.jsxDEV("button",{
                    type:"button",
                    onClick:()=>setQuickAddFilter("all"),
                    className:`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${quickAddFilter === "all" ? "bg-white text-stone-900 shadow-2xs font-bold" : "text-stone-500 hover:text-stone-800"}`,
                    children:"All (" + quickAddItems.length + ")"
                  }),
                  t.jsxDEV("button",{
                    type:"button",
                    onClick:()=>setQuickAddFilter("commission"),
                    className:`px-2.5 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${quickAddFilter === "commission" ? "bg-white text-amber-950 shadow-2xs font-bold" : "text-stone-500 hover:text-stone-800"}`,
                    children:[t.jsxDEV("span",{children:"🎨"}),t.jsxDEV("span",{children:"Commissions (" + quickAddItems.filter(it=>it.category==="commission").length + ")"})]
                  }),
                  t.jsxDEV("button",{
                    type:"button",
                    onClick:()=>setQuickAddFilter("items"),
                    className:`px-2.5 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${quickAddFilter === "items" ? "bg-white text-stone-900 shadow-2xs font-bold" : "text-stone-500 hover:text-stone-800"}`,
                    children:[t.jsxDEV("span",{children:"👜"}),t.jsxDEV("span",{children:"Staples (" + quickAddItems.filter(it=>it.category==="items").length + ")"})]
                  })
                ]}),

                // Customize Slots Button
                t.jsxDEV("button",{
                  type:"button",
                  onClick:()=>{setEditingSlot(null);setIsQuickAddEditModalOpen(true);},
                  className:"px-2.5 sm:px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-xs flex items-center gap-1.5 transition-all border border-stone-300 shadow-2xs cursor-pointer",
                  title:"Add, edit prices, or remove slots you do not offer",
                  children:[
                    t.jsxDEV("span",{className:"text-xs",children:"✏️"}),
                    t.jsxDEV("span",{children:"Customize Slots"})
                  ]
                }),

                // Custom Slot Button (opens single bespoke amount modal)
                t.jsxDEV("button",{
                  type:"button",
                  onClick:()=>handleOpenCustomCommission("Custom Commission Slot", 100),
                  className:"px-3 py-1.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white font-bold text-xs flex items-center gap-1 transition-all active:scale-95 shadow-2xs cursor-pointer",
                  title:"Create a bespoke commission slot with custom price",
                  children:[
                    t.jsxDEV(qr,{size:13}),
                    t.jsxDEV("span",{className:"hidden sm:inline",children:"Custom Slot..."}),
                    t.jsxDEV("span",{className:"sm:hidden",children:"Custom..."})
                  ]
                }),

                // Toggle Expand/Collapse
                t.jsxDEV("button",{
                  type:"button",
                  onClick:()=>setIsQuickAddOpen(!isQuickAddOpen),
                  className:"p-1.5 rounded-xl hover:bg-stone-200/60 text-stone-500 hover:text-stone-800 transition-all cursor-pointer",
                  title:isQuickAddOpen ? "Collapse Quick Add" : "Expand Quick Add",
                  children:t.jsxDEV("span",{className:"text-xs font-mono font-bold px-1",children:isQuickAddOpen ? "▲" : "▼"})
                })
              ]})
            ]
          }),

          // Grid of Quick Add Buttons (when expanded)
          isQuickAddOpen && t.jsxDEV("div",{
            className:"p-3 sm:p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3",
            children:quickAddItems.filter(it => quickAddFilter === "all" || it.category === quickAddFilter).length === 0 ? t.jsxDEV("div",{className:"col-span-full py-6 text-center text-stone-500 bg-stone-50/50 rounded-2xl border border-dashed border-stone-200",children:[
                t.jsxDEV("p",{className:"text-xs font-medium mb-2",children:"No slots matching this category filter."}),
                t.jsxDEV("button",{
                  type:"button",
                  onClick:()=>{setEditingSlot(null);setIsQuickAddEditModalOpen(true);},
                  className:"px-3 py-1.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold cursor-pointer shadow-xs",
                  children:"+ Add / Restore Slots"
                })
              ]}) : quickAddItems.filter(it => quickAddFilter === "all" || it.category === quickAddFilter).map(item => {
              const inCart = cart.find(ci => ci.id === item.id);
              const cartQty = inCart ? inCart.quantity : 0;
              const isComm = item.isCommission;

              return t.jsxDEV("div",{
                className:`group relative flex flex-col justify-between p-3 rounded-2xl border transition-all duration-150 ${cartQty > 0 ? "border-amber-500 ring-2 ring-amber-400/40 bg-amber-50/40 shadow-xs" : (isComm ? "border-amber-200/90 bg-linear-to-b from-amber-50/50 to-white hover:border-amber-400 hover:shadow-xs" : "border-stone-200 bg-white hover:border-stone-300 hover:shadow-xs")}`,
                children:[
                  // Top Row: Emoji Icon + Badge + Price
                  t.jsxDEV("div",{className:"flex items-start justify-between gap-1.5 mb-2",children:[
                    t.jsxDEV("div",{className:"flex items-center gap-1.5",children:[
                      t.jsxDEV("span",{className:"text-xl select-none leading-none",children:item.iconEmoji || (isComm ? "🧶" : "👜")}),
                      t.jsxDEV("span",{
                        className:`text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded-md ${isComm ? "bg-amber-100 text-amber-800 border border-amber-200" : "bg-stone-100 text-stone-600 border border-stone-200"}`,
                        children:item.badge
                      })
                    ]}),
                    // Price Tag
                    t.jsxDEV("span",{
                      className:"font-serif font-bold text-stone-900 font-mono text-xs sm:text-sm tracking-tight",
                      children:"$" + Number(item.price || 0).toFixed(2)
                    })
                  ]}),

                  // Item Title & Subtitle
                  t.jsxDEV("div",{className:"mb-2.5",children:[
                    t.jsxDEV("h4",{className:"font-bold text-xs text-stone-900 leading-snug line-clamp-1 group-hover:text-amber-800 transition-colors",children:item.name}),
                    t.jsxDEV("p",{className:"text-[10px] text-stone-500 truncate leading-tight mt-0.5",children:item.description || (isComm ? "Custom bespoke order" : "Studio ready item")})
                  ]}),

                  // Actions: One-Tap Add Button + Direct Ring-Up Button
                  t.jsxDEV("div",{className:"flex items-center gap-1.5 mt-auto pt-1",children:[
                    // Main One-Tap Add to Cart Button
                    t.jsxDEV("button",{
                      type:"button",
                      onClick:()=>addToCart(item),
                      className:`flex-1 py-1.5 px-2 rounded-xl text-xs font-bold transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-1 ${cartQty > 0 ? "bg-amber-600 hover:bg-amber-700 text-white shadow-2xs" : (isComm ? "bg-amber-900/90 hover:bg-amber-950 text-white shadow-2xs" : "bg-stone-900 hover:bg-stone-800 text-white")}`,
                      title:"Add 1 to register ticket",
                      children:[
                        cartQty > 0 ? t.jsxDEV(rn,{size:12}) : t.jsxDEV(Ci,{size:12}),
                        t.jsxDEV("span",{children:cartQty > 0 ? "+" + cartQty + " in Cart" : "1-Tap Add"})
                      ]
                    }),

                    // Fast Direct Ring-up (Single Item Checkout)
                    t.jsxDEV("button",{
                      type:"button",
                      onClick:()=>handleOpenCheckout(item),
                      className:"p-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 transition-all active:scale-90 cursor-pointer border border-stone-200",
                      title:"Ring up immediately as single transaction",
                      children:t.jsxDEV(Aw,{size:13})
                    })
                  ]})
                ]
              }, item.id);
            })
          })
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
              style: selectedCategory === "all" ? { backgroundColor: '#1c1917', color: '#ffffff', borderColor: '#1c1917' } : { backgroundColor: '#ffffff', color: '#292524', borderColor: '#e7e5e4' },
              className:`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer border ${selectedCategory === "all" ? "shadow-xs" : "hover:bg-stone-50"}`,
              children:[
                t.jsxDEV($s,{size:15}),
                t.jsxDEV("span",{children:"All Items"}),
                t.jsxDEV("span",{
                  style: selectedCategory === "all" ? { backgroundColor: 'rgba(255,255,255,0.25)', color: '#ffffff' } : { backgroundColor: '#f5f5f4', color: '#57534e' },
                  className:"text-[10px] px-1.5 py-0.2 rounded-full font-mono",
                  children:categoryCounts.all
                })
              ]
            }),

            // Totes & Shoppers Tab
            t.jsxDEV("button",{
              type:"button",
              onClick:()=>setSelectedCategory("totes"),
              style: selectedCategory === "totes" ? { backgroundColor: '#1c1917', color: '#ffffff', borderColor: '#1c1917' } : { backgroundColor: '#ffffff', color: '#292524', borderColor: '#e7e5e4' },
              className:`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer border ${selectedCategory === "totes" ? "shadow-xs" : "hover:bg-stone-50"}`,
              children:[
                t.jsxDEV("span",{children:"👜"}),
                t.jsxDEV("span",{children:"Totes & Shoppers"}),
                categoryCounts.totes > 0 && t.jsxDEV("span",{
                  style: selectedCategory === "totes" ? { backgroundColor: 'rgba(255,255,255,0.25)', color: '#ffffff' } : { backgroundColor: '#f5f5f4', color: '#57534e' },
                  className:"text-[10px] px-1.5 py-0.2 rounded-full font-mono",
                  children:categoryCounts.totes
                })
              ]
            }),

            // Crossbody & Mini Tab
            t.jsxDEV("button",{
              type:"button",
              onClick:()=>setSelectedCategory("crossbody"),
              style: selectedCategory === "crossbody" ? { backgroundColor: '#1c1917', color: '#ffffff', borderColor: '#1c1917' } : { backgroundColor: '#ffffff', color: '#292524', borderColor: '#e7e5e4' },
              className:`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer border ${selectedCategory === "crossbody" ? "shadow-xs" : "hover:bg-stone-50"}`,
              children:[
                t.jsxDEV("span",{children:"👛"}),
                t.jsxDEV("span",{children:"Crossbody & Mini"}),
                categoryCounts.crossbody > 0 && t.jsxDEV("span",{
                  style: selectedCategory === "crossbody" ? { backgroundColor: 'rgba(255,255,255,0.25)', color: '#ffffff' } : { backgroundColor: '#f5f5f4', color: '#57534e' },
                  className:"text-[10px] px-1.5 py-0.2 rounded-full font-mono",
                  children:categoryCounts.crossbody
                })
              ]
            }),

            // Backpacks Tab
            t.jsxDEV("button",{
              type:"button",
              onClick:()=>setSelectedCategory("backpacks"),
              style: selectedCategory === "backpacks" ? { backgroundColor: '#1c1917', color: '#ffffff', borderColor: '#1c1917' } : { backgroundColor: '#ffffff', color: '#292524', borderColor: '#e7e5e4' },
              className:`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer border ${selectedCategory === "backpacks" ? "shadow-xs" : "hover:bg-stone-50"}`,
              children:[
                t.jsxDEV("span",{children:"🎒"}),
                t.jsxDEV("span",{children:"Backpacks & Slings"}),
                categoryCounts.backpacks > 0 && t.jsxDEV("span",{
                  style: selectedCategory === "backpacks" ? { backgroundColor: 'rgba(255,255,255,0.25)', color: '#ffffff' } : { backgroundColor: '#f5f5f4', color: '#57534e' },
                  className:"text-[10px] px-1.5 py-0.2 rounded-full font-mono",
                  children:categoryCounts.backpacks
                })
              ]
            }),

            // Accessories Tab
            t.jsxDEV("button",{
              type:"button",
              onClick:()=>setSelectedCategory("accessories"),
              style: selectedCategory === "accessories" ? { backgroundColor: '#1c1917', color: '#ffffff', borderColor: '#1c1917' } : { backgroundColor: '#ffffff', color: '#292524', borderColor: '#e7e5e4' },
              className:`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer border ${selectedCategory === "accessories" ? "shadow-xs" : "hover:bg-stone-50"}`,
              children:[
                t.jsxDEV(i7,{size:14}),
                t.jsxDEV("span",{children:"Straps & Accs"}),
                categoryCounts.accessories > 0 && t.jsxDEV("span",{
                  style: selectedCategory === "accessories" ? { backgroundColor: 'rgba(255,255,255,0.25)', color: '#ffffff' } : { backgroundColor: '#f5f5f4', color: '#57534e' },
                  className:"text-[10px] px-1.5 py-0.2 rounded-full font-mono",
                  children:categoryCounts.accessories
                })
              ]
            }),

            // In Stock Tab
            t.jsxDEV("button",{
              type:"button",
              onClick:()=>setSelectedCategory(c => c === "in_stock" ? "all" : "in_stock"),
              style: selectedCategory === "in_stock" ? { backgroundColor: '#065f46', color: '#ffffff', borderColor: '#047857' } : { backgroundColor: '#ecfdf5', color: '#064e3b', borderColor: '#a7f3d0' },
              className:`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer border ${selectedCategory === "in_stock" ? "shadow-xs" : "hover:bg-emerald-100"}`,
              children:[
                t.jsxDEV("span",{children:"✨"}),
                t.jsxDEV("span",{children:"In Stock"}),
                t.jsxDEV("span",{
                  style: selectedCategory === "in_stock" ? { backgroundColor: 'rgba(255,255,255,0.25)', color: '#ffffff' } : { backgroundColor: 'rgba(6,78,59,0.15)', color: '#064e3b' },
                  className:"text-[10px] px-1.5 py-0.2 rounded-full font-mono",
                  children:categoryCounts.in_stock
                })
              ]
            }),

            // Low Stock Tab
            categoryCounts.low_stock > 0 && t.jsxDEV("button",{
              type:"button",
              onClick:()=>setSelectedCategory(c => c === "low_stock" ? "all" : "low_stock"),
              style: selectedCategory === "low_stock" ? { backgroundColor: '#b45309', color: '#ffffff', borderColor: '#92400e' } : { backgroundColor: '#fffbeb', color: '#78350f', borderColor: '#fde68a' },
              className:`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer border ${selectedCategory === "low_stock" ? "shadow-xs" : "hover:bg-amber-100"}`,
              children:[
                t.jsxDEV("span",{children:"⚡"}),
                t.jsxDEV("span",{children:"Low Stock"}),
                t.jsxDEV("span",{
                  style: selectedCategory === "low_stock" ? { backgroundColor: 'rgba(255,255,255,0.25)', color: '#ffffff' } : { backgroundColor: 'rgba(120,53,15,0.15)', color: '#78350f' },
                  className:"text-[10px] px-1.5 py-0.2 rounded-full font-mono",
                  children:categoryCounts.low_stock
                })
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
            className:`group relative flex flex-col bg-white rounded-3xl border transition-all duration-200 overflow-hidden shadow-2xs hover:shadow-md ${cartQty > 0 ? "border-amber-400 ring-2 ring-amber-300/40" : "border-stone-200/80 hover:border-stone-300"}`,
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
                      className:`px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase backdrop-blur-md shadow-xs ${item.stock > 2 ? "bg-emerald-600/90 text-white" : item.stock > 0 ? "bg-amber-600/90 text-white animate-pulse" : "bg-stone-800/80 text-stone-200"}`,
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
                            className:`p-2 rounded-xl text-xs font-bold transition-all active:scale-90 cursor-pointer flex items-center justify-center ${cartQty > 0 ? "bg-amber-600 text-white shadow-xs" : "bg-stone-900 hover:bg-stone-800 text-white"}`,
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
          }, item.id);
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
            }, item.id))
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

              // Custom Order Deposit Selector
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
                className:"space-y-1.5",
                children:[
                  t.jsxDEV("label",{className:"text-xs font-bold text-stone-600 block uppercase tracking-wider",children:"Quick Discount:"}),
                  t.jsxDEV("div",{
                    className:"flex flex-wrap gap-2",
                    children:[
                      t.jsxDEV("button",{type:"button",onClick:()=>{setDiscountPercent(0);setDiscountAmount(0);},className:`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-colors ${discountPercent === 0 && discountAmount === 0 ? "bg-stone-800 text-white border-stone-800" : "bg-stone-50 border-stone-200 text-stone-600"}`,children:"None"}),
                      t.jsxDEV("button",{type:"button",onClick:()=>{setDiscountPercent(10);setDiscountAmount(0);},className:`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-colors ${discountPercent === 10 ? "bg-stone-800 text-white border-stone-800" : "bg-stone-50 border-stone-200 text-stone-600"}`,children:"10% Off"}),
                      t.jsxDEV("button",{type:"button",onClick:()=>{setDiscountPercent(15);setDiscountAmount(0);},className:`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-colors ${discountPercent === 15 ? "bg-stone-800 text-white border-stone-800" : "bg-stone-50 border-stone-200 text-stone-600"}`,children:"15% Off"}),
                      t.jsxDEV("button",{type:"button",onClick:()=>{setDiscountAmount(10);setDiscountPercent(0);},className:`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-colors ${discountAmount === 10 ? "bg-stone-800 text-white border-stone-800" : "bg-stone-50 border-stone-200 text-stone-600"}`,children:"-$10 Off"})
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
                        className:`p-3 rounded-2xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 ${wt === "SQUARE_TAP" ? "bg-purple-600 text-white border-purple-600 shadow-sm scale-[1.02]" : "bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100"}`,
                        children:[
                          t.jsxDEV($1,{size:20}),
                          t.jsxDEV("span",{className:"text-xs font-bold",children:"Square Tap"})
                        ]
                      }),
                      // Cash
                      t.jsxDEV("button",{
                        type:"button",
                        onClick:()=>zt("CASH"),
                        className:`p-3 rounded-2xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 ${wt === "CASH" ? "bg-emerald-700 text-white border-emerald-700 shadow-sm scale-[1.02]" : "bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100"}`,
                        children:[
                          t.jsxDEV(mc,{size:20}),
                          t.jsxDEV("span",{className:"text-xs font-bold",children:"Cash"})
                        ]
                      }),
                      // Card / Other
                      t.jsxDEV("button",{
                        type:"button",
                        onClick:()=>zt("CARD"),
                        className:`p-3 rounded-2xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 ${wt === "CARD" ? "bg-blue-600 text-white border-blue-600 shadow-sm scale-[1.02]" : "bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100"}`,
                        children:[
                          t.jsxDEV(Rb,{size:20}),
                          t.jsxDEV("span",{className:"text-xs font-bold",children:"Card / Venmo"})
                        ]
                      }),
                      // In-Kind Donation
                      t.jsxDEV("button",{
                        type:"button",
                        onClick:()=>zt("DONATION"),
                        className:`p-3 rounded-2xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 ${wt === "DONATION" ? "bg-rose-700 text-white border-rose-700 shadow-sm scale-[1.02]" : "bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100"}`,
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
                    className:`p-2 rounded-xl text-center font-bold text-sm ${cashGiven >= checkoutTotal ? "bg-emerald-600 text-white" : "bg-amber-200 text-amber-900"}`,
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
                onClick:()=>{
                  if(wt === "SQUARE_TAP"){
                    setIsSquareModalOpen(true);
                  } else {
                    handleExecuteSale();
                  }
                },
                style: wt === "SQUARE_TAP" ? { backgroundColor: '#7e22ce', color: '#ffffff' } : (wt === "DONATION" ? { backgroundColor: '#be123c', color: '#ffffff' } : { backgroundColor: '#047857', color: '#ffffff' }),
                className:`flex-2 py-3 rounded-2xl font-bold text-sm text-white shadow-lg transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-1.5`,
                children:[
                  wt === "SQUARE_TAP" ? t.jsxDEV($1,{size:18}) : t.jsxDEV(rn,{size:18}),
                  t.jsxDEV("span",{
                    style:{color:'#ffffff'},
                    children:isRecordingSale 
                      ? "Recording..." 
                      : (wt === "DONATION" 
                          ? "Record Tax Donation Ticket" 
                          : (wt === "SQUARE_TAP" 
                              ? "Pay $" + checkoutTotal.toFixed(2) + " with Square 💳" 
                              : "Complete $" + checkoutTotal.toFixed(2) + " Sale"))
                  })
                ]
              })
            ]
          })
        ]
      })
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

    // SALE COMPLETED & CUSTOM ORDER DEPOSIT RECEIPT MODAL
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

                  lastCompletedSale.isDeposit ? t.jsxDEV(t.Fragment,{children:[
                    t.jsxDEV("div",{className:"flex justify-between",children:[
                      t.jsxDEV("span",{className:"text-stone-500",children:"Total Commission Price:"}),
                      t.jsxDEV("span",{className:"font-bold font-mono text-stone-800",children:"$" + Number(lastCompletedSale.totalCommission || 0).toFixed(2)})
                    ]}),
                    t.jsxDEV("div",{className:"flex justify-between text-emerald-700 font-bold",children:[
                      t.jsxDEV("span",{children:"Deposit Paid Today:"}),
                      t.jsxDEV("span",{className:"font-mono text-sm",children:"$" + Number(lastCompletedSale.depositCollected || 0).toFixed(2)})
                    ]}),
                    t.jsxDEV("div",{className:"flex justify-between p-2 rounded-xl bg-amber-100/80 border border-amber-300 font-bold text-amber-950",children:[
                      t.jsxDEV("span",{children:"Balance Due at Delivery:"}),
                      t.jsxDEV("span",{className:"font-mono text-sm",children:"$" + Number(lastCompletedSale.balanceDue || 0).toFixed(2)})
                    ]})
                  ]}) : t.jsxDEV(t.Fragment,{children:[
                    t.jsxDEV("div",{className:"flex justify-between",children:[
                      t.jsxDEV("span",{className:"text-stone-500",children:"Total Paid:"}),
                      t.jsxDEV("span",{className:"font-bold font-mono text-base text-stone-900",children:"$" + Number(lastCompletedSale.total || 0).toFixed(2)})
                    ]}),
                    lastCompletedSale.changeDue !== null && t.jsxDEV("div",{className:"flex justify-between text-emerald-700 font-bold",children:[
                      t.jsxDEV("span",{children:"Change Given:"}),
                      t.jsxDEV("span",{className:"font-mono",children:"$" + Number(lastCompletedSale.changeDue).toFixed(2)})
                    ]})
                  ]}),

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

    // CAMERA QR SCANNER MODAL (Child inside Fragment)
    isScannerOpen && C.createElement(CameraQRScannerModal,{
      isOpen:isScannerOpen,
      onClose:()=>setIsScannerOpen(false),
      onScan:(item)=>addToCart(item),
      catalog:ft,
      allItems:allStudioItems
    }),

    // DONATION TAX TICKET MODAL (Child inside Fragment)
    // SQUARE PAYMENT MODAL (Child inside Fragment)
    isSquareModalOpen && C.createElement(SquarePaymentModal,{
      isOpen:isSquareModalOpen,
      onClose:()=>{
        setIsSquareModalOpen(false);
        showToast("Square checkout cancelled. No payment recorded.");
      },
      onConfirm:async (details)=>{
        await handleExecuteSale(details);
        setIsSquareModalOpen(false);
      },
      items:activeCheckoutItem === "CART" ? cart : (activeCheckoutItem ? [activeCheckoutItem] : []),
      total:checkoutTotal,
      customerName:customerName,
      setCustomerName:setCustomerName,
      customerEmail:customerEmail,
      setCustomerEmail:setCustomerEmail,
      marketName:(g && g.name) || "Market Booth",
      isStudioMode:isStudioMode,
      isRecording:isRecordingSale
    }),

        // MANAGE QUICK ADD & COMMISSION SLOTS MODAL
    isQuickAddEditModalOpen && t.jsxDEV("div",{
      className:"fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 backdrop-blur-xs p-4 overflow-y-auto",
      children:t.jsxDEV("div",{
        className:"bg-white rounded-3xl max-w-xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-stone-200 overflow-hidden",
        children:[
          // Header
          t.jsxDEV("div",{
            className:"px-5 py-4 border-b border-stone-200 flex items-center justify-between bg-stone-50/90",
            children:[
              t.jsxDEV("div",{children:[
                t.jsxDEV("h3",{className:"font-serif font-bold text-lg text-stone-900",children:"Manage Quick Add & Commission Slots"}),
                t.jsxDEV("p",{className:"text-xs text-stone-500 mt-0.5",children:"Customize names, prices, or remove slots and items you do not offer"})
              ]}),
              t.jsxDEV("button",{
                type:"button",
                onClick:()=>{setIsQuickAddEditModalOpen(false);setEditingSlot(null);},
                className:"p-2 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors cursor-pointer",
                children:t.jsxDEV(on,{size:18})
              })
            ]
          }),

          // Content
          t.jsxDEV("div",{
            className:"p-5 overflow-y-auto flex-1 space-y-4",
            children:editingSlot !== null ? [
              // Edit Form
              t.jsxDEV("div",{
                className:"bg-stone-50 rounded-2xl p-4 border border-stone-200 space-y-3.5",
                children:[
                  t.jsxDEV("div",{className:"flex items-center justify-between border-b border-stone-200 pb-2",children:[
                    t.jsxDEV("h4",{className:"font-bold text-sm text-stone-900",children:editingSlot === "NEW" ? "Add New Quick Slot" : "Edit Slot Details"}),
                    t.jsxDEV("button",{
                      type:"button",
                      onClick:()=>setEditingSlot(null),
                      className:"text-xs text-stone-500 hover:text-stone-800 font-semibold cursor-pointer",
                      children:"Back to list"
                    })
                  ]}),

                  // Name
                  t.jsxDEV("div",{children:[
                    t.jsxDEV("label",{className:"block text-xs font-bold text-stone-700 mb-1",children:"Slot Name / Title *"}),
                    t.jsxDEV("input",{
                      type:"text",
                      value:editingForm.name,
                      onChange:(e)=>setEditingForm(prev=>({...prev, name: e.target.value})),
                      placeholder:"e.g. Custom Chunky Tote Slot, Acrylic Strap",
                      className:"w-full px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs font-medium focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
                    })
                  ]}),

                  // Price & Category
                  t.jsxDEV("div",{className:"grid grid-cols-2 gap-3",children:[
                    t.jsxDEV("div",{children:[
                      t.jsxDEV("label",{className:"block text-xs font-bold text-stone-700 mb-1",children:"Price ($) *"}),
                      t.jsxDEV("input",{
                        type:"number",
                        step:"0.5",
                        min:"0",
                        value:editingForm.price,
                        onChange:(e)=>setEditingForm(prev=>({...prev, price: e.target.value})),
                        className:"w-full px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs font-medium font-mono focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
                      })
                    ]}),
                    t.jsxDEV("div",{children:[
                      t.jsxDEV("label",{className:"block text-xs font-bold text-stone-700 mb-1",children:"Slot Type"}),
                      t.jsxDEV("select",{
                        value:editingForm.category,
                        onChange:(e)=>setEditingForm(prev=>({...prev, category: e.target.value})),
                        className:"w-full px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs font-medium focus:ring-2 focus:ring-amber-500 focus:outline-hidden",
                        children:[
                          t.jsxDEV("option",{value:"commission",children:"🎨 Custom Commission Slot"}),
                          t.jsxDEV("option",{value:"items",children:"👜 Studio Staple / Item"})
                        ]
                      })
                    ]})
                  ]}),

                  // Badge & Emoji
                  t.jsxDEV("div",{className:"grid grid-cols-2 gap-3",children:[
                    t.jsxDEV("div",{children:[
                      t.jsxDEV("label",{className:"block text-xs font-bold text-stone-700 mb-1",children:"Badge Label"}),
                      t.jsxDEV("input",{
                        type:"text",
                        value:editingForm.badge,
                        onChange:(e)=>setEditingForm(prev=>({...prev, badge: e.target.value})),
                        placeholder:"e.g. Bespoke, Deposit, Staple, Add-on",
                        className:"w-full px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs font-medium focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
                      })
                    ]}),
                    t.jsxDEV("div",{children:[
                      t.jsxDEV("label",{className:"block text-xs font-bold text-stone-700 mb-1",children:"Emoji Icon"}),
                      t.jsxDEV("div",{className:"flex items-center gap-1.5",children:[
                        t.jsxDEV("input",{
                          type:"text",
                          value:editingForm.iconEmoji,
                          onChange:(e)=>setEditingForm(prev=>({...prev, iconEmoji: e.target.value})),
                          className:"w-12 text-center py-1.5 bg-white border border-stone-300 rounded-xl text-lg font-medium focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
                        }),
                        t.jsxDEV("div",{className:"flex gap-1 flex-wrap",children:["🧶","👜","🪡","🔖","⛓️","✨","🌸","🧼"].map(em =>
                          t.jsxDEV("button",{
                            type:"button",
                            onClick:()=>setEditingForm(prev=>({...prev, iconEmoji: em})),
                            className:"w-7 h-7 flex items-center justify-center rounded-lg bg-white border border-stone-200 hover:bg-stone-100 text-sm cursor-pointer",
                            children:em
                          }, em)
                        )})
                      ]})
                    ]})
                  ]}),

                  // Description
                  t.jsxDEV("div",{children:[
                    t.jsxDEV("label",{className:"block text-xs font-bold text-stone-700 mb-1",children:"Short Description"}),
                    t.jsxDEV("input",{
                      type:"text",
                      value:editingForm.description,
                      onChange:(e)=>setEditingForm(prev=>({...prev, description: e.target.value})),
                      placeholder:"e.g. Handcrafted chunky yarn custom tote slot",
                      className:"w-full px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs font-medium focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
                    })
                  ]}),

                  // Form Actions
                  t.jsxDEV("div",{className:"flex items-center justify-end gap-2 pt-2 border-t border-stone-200",children:[
                    t.jsxDEV("button",{
                      type:"button",
                      onClick:()=>setEditingSlot(null),
                      className:"px-3.5 py-2 rounded-xl text-stone-600 hover:bg-stone-200 font-bold text-xs cursor-pointer",
                      children:"Cancel"
                    }),
                    t.jsxDEV("button",{
                      type:"button",
                      onClick:handleSaveSlotForm,
                      className:"px-4 py-2 rounded-xl bg-amber-700 hover:bg-amber-800 text-white font-bold text-xs shadow-xs cursor-pointer",
                      children:editingSlot === "NEW" ? "Add Slot to Register" : "Save Changes"
                    })
                  ]})
                ]
              })
            ] : [
              // Slot List with Remove buttons
              t.jsxDEV("div",{className:"space-y-3",children:[
                t.jsxDEV("div",{className:"flex items-center justify-between gap-2 pb-1 border-b border-stone-100",children:[
                  t.jsxDEV("button",{
                    type:"button",
                    onClick:()=>handleOpenEditSlot(null),
                    className:"px-3.5 py-1.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white font-bold text-xs flex items-center gap-1.5 shadow-2xs cursor-pointer",
                    children:[
                      t.jsxDEV(qr,{size:13}),
                      t.jsxDEV("span",{children:"+ Add New Slot / Item"})
                    ]
                  }),
                  t.jsxDEV("button",{
                    type:"button",
                    onClick:handleResetQuickItems,
                    className:"px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-600 font-semibold text-xs transition-colors cursor-pointer border border-stone-200",
                    title:"Restore default crochet studio slots",
                    children:"Reset Defaults"
                  })
                ]}),

                t.jsxDEV("div",{
                  className:"space-y-2 max-h-[50vh] overflow-y-auto pr-1",
                  children:quickAddItems.map(item => {
                    const isComm = item.category === "commission";
                    return t.jsxDEV("div",{
                      className:"p-3 rounded-2xl border border-stone-200 hover:border-amber-300 bg-white flex items-center justify-between gap-3 transition-colors shadow-2xs",
                      children:[
                        // Left info
                        t.jsxDEV("div",{className:"flex items-center gap-3 min-w-0 flex-1",children:[
                          t.jsxDEV("div",{
                            className:`w-10 h-10 rounded-2xl flex items-center justify-center text-xl shrink-0 border ${isComm ? "bg-amber-50 border-amber-200" : "bg-stone-50 border-stone-200"}`,
                            children:item.iconEmoji || (isComm ? "🧶" : "👜")
                          }),
                          t.jsxDEV("div",{className:"min-w-0 flex-1",children:[
                            t.jsxDEV("div",{className:"flex items-center gap-2 flex-wrap",children:[
                              t.jsxDEV("h5",{className:"font-bold text-xs sm:text-sm text-stone-900 truncate",children:item.name}),
                              t.jsxDEV("span",{
                                className:`text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.2 rounded ${isComm ? "bg-amber-100 text-amber-800" : "bg-stone-100 text-stone-600"}`,
                                children:item.badge
                              }),
                              t.jsxDEV("span",{
                                className:"text-[9px] uppercase font-semibold text-stone-400",
                                children:isComm ? "Commission" : "Staple"
                              })
                            ]}),
                            t.jsxDEV("div",{className:"flex items-center gap-2 mt-0.5 text-xs",children:[
                              t.jsxDEV("span",{className:"font-mono font-bold text-amber-900",children:"$" + Number(item.price || 0).toFixed(2)}),
                              t.jsxDEV("span",{className:"text-stone-300",children:"•"}),
                              t.jsxDEV("span",{className:"text-stone-500 text-[11px] truncate",children:item.description || "Studio quick slot"})
                            ]})
                          ]})
                        ]}),

                        // Actions
                        t.jsxDEV("div",{className:"flex items-center gap-1.5 shrink-0",children:[
                          t.jsxDEV("button",{
                            type:"button",
                            onClick:()=>handleOpenEditSlot(item),
                            className:"px-2.5 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-xs flex items-center gap-1 transition-colors cursor-pointer border border-stone-200",
                            title:"Edit price or label",
                            children:[
                              t.jsxDEV("span",{children:"✏️"}),
                              t.jsxDEV("span",{className:"hidden sm:inline",children:"Edit"})
                            ]
                          }),
                          t.jsxDEV("button",{
                            type:"button",
                            onClick:()=>handleDeleteQuickItem(item.id),
                            className:"px-2.5 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 font-bold text-xs flex items-center gap-1 transition-colors cursor-pointer border border-red-200",
                            title:"Remove this slot (if you do not offer it)",
                            children:[
                              t.jsxDEV(on,{size:12}),
                              t.jsxDEV("span",{className:"hidden sm:inline",children:"Remove"})
                            ]
                          })
                        ]})
                      ]
                    }, item.id);
                  })
                })
              ]})
            ]
          }),

          // Footer
          t.jsxDEV("div",{
            className:"px-5 py-3 border-t border-stone-200 bg-stone-50 flex items-center justify-between text-xs text-stone-500",
            children:[
              t.jsxDEV("span",{children:"Changes are saved immediately and persist across sessions."}),
              t.jsxDEV("button",{
                type:"button",
                onClick:()=>{setIsQuickAddEditModalOpen(false);setEditingSlot(null);},
                className:"px-4 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs cursor-pointer",
                children:"Done"
              })
            ]
          })
        ]
      })
    }),

    activeTaxTicket && C.createElement(DonationTicketModal,{
      ticket:activeTaxTicket,
      onClose:()=>setActiveTaxTicket(null)
    })
  ]}))
}
