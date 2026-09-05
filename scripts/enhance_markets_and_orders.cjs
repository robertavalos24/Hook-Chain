const fs = require("fs");
const path = require("path");

const bundlePath = path.join(__dirname, "../assets/index-DvHwwmCa.js");
let bundle = fs.readFileSync(bundlePath, "utf8");

console.log("Starting enhance_markets_and_orders.cjs...");

// 1. Expose __appMarkets, __updateAppMarket, __updateAppOrder, __appContext on window before QR.Provider return
const qrTarget = "D=()=>{Dn(NJ),Zt(gJ),Ot(vJ),dn([])};return t.jsxDEV(QR.Provider,";
const qrReplacement = `D=()=>{Dn(NJ),Zt(gJ),Ot(vJ),dn([])};
try {
  window.__appContext = {
    materials: qt,
    recipes: Xt,
    orders: Pt,
    markets: Fn,
    updateMarket: Fe,
    updateOrder: Xo,
    addOrder: Ka
  };
  window.__appMarkets = Fn;
  window.__updateAppMarket = Fe;
  window.__updateAppOrder = Xo;
} catch(e) {}
return t.jsxDEV(QR.Provider,`;

if (bundle.includes(qrTarget)) {
  bundle = bundle.replace(qrTarget, qrReplacement);
  console.log("1. Exposed window.__appMarkets & window.__updateAppMarket!");
} else {
  console.log("1. QR.Provider target already updated or not found");
}

// 2. Add "Include in Market" button on each ready-made bag card in ReadyMadeInventory (use)
const markSoldTarget = `children:[t.jsxDEV(Qc,{size:12,className:"fill-stone-950 text-stone-950"},void 0,!1,{fileName:"/app/applet/src/components/ReadyMadeInventory.tsx",lineNumber:972,columnNumber:23},this),t.jsxDEV("span",{children:"Reserve (48h)"},void 0,!1,{fileName:"/app/applet/src/components/ReadyMadeInventory.tsx",lineNumber:973,columnNumber:23},this)]},void 0,!0,{fileName:"/app/applet/src/components/ReadyMadeInventory.tsx",lineNumber:966,columnNumber:21},this)]},void 0,!0,{fileName:"/app/applet/src/components/ReadyMadeInventory.tsx",lineNumber:955,columnNumber:19},this)`;

const markSoldWithMarket = markSoldTarget + `,
t.jsxDEV("button",{
  type:"button",
  onClick:()=>{
    const activeMarkets = (window.__appMarkets || []).filter(m => m.status !== "cancelled" && m.status !== "completed");
    if (!activeMarkets || activeMarkets.length === 0) {
      alert("No upcoming markets found. Please create a market in Market Tracker first.");
      return;
    }
    const marketList = activeMarkets.map((m, idx) => (idx + 1) + ". " + m.name + " (" + (m.startDate || "Upcoming") + ")").join("\\n");
    const choice = prompt("Select Market to include \\"" + H.name + "\\" in:\\n" + marketList + "\\n\\nEnter market number (1-" + activeMarkets.length + "):", "1");
    if (!choice) return;
    const mIdx = parseInt(choice, 10) - 1;
    if (isNaN(mIdx) || mIdx < 0 || mIdx >= activeMarkets.length) {
      alert("Invalid market selection.");
      return;
    }
    const targetMarket = activeMarkets[mIdx];
    const qtyStr = prompt("Quantity to allocate to " + targetMarket.name + ":", String(H.stock || 1));
    if (!qtyStr) return;
    const qty = parseInt(qtyStr, 10) || 1;
    const priceStr = prompt("Suggested price at market booth ($):", String(H.retailPrice || 65));
    const price = parseFloat(priceStr) || (H.retailPrice || 65);
    
    const existing = targetMarket.bagTargets || [];
    const updated = [...existing, {
      id: "tgt-" + Date.now() + "-" + Math.random().toString(36).substr(2, 4),
      bagName: H.name,
      targetQuantity: qty,
      completedQuantity: Math.min(qty, H.stock || 0),
      suggestedPrice: price,
      colorway: H.colorHex || "Ready-Made Stock",
      notes: "Allocated from Ready-Made Bags inventory"
    }];
    
    if (window.__updateAppMarket) {
      window.__updateAppMarket(targetMarket.id, { bagTargets: updated });
      alert("✓ Included " + qty + "x " + H.name + " in " + targetMarket.name + " booth targets!");
    }
  },
  className:"w-full mt-1.5 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-white font-bold text-[11px] border border-stone-800 transition-colors shadow-2xs cursor-pointer flex items-center justify-center gap-1.5",
  title:"Include this ready-made bag in an upcoming market booth",
  children:[
    t.jsxDEV("span",{children:"🎪"}),
    t.jsxDEV("span",{children:"Include in Market Booth"})
  ]
})`;

if (bundle.includes(markSoldTarget)) {
  bundle = bundle.replace(markSoldTarget, markSoldWithMarket);
  console.log("2. Added 'Include in Market Booth' button to ReadyMadeInventory cards!");
} else {
  console.log("2. Could not find markSoldTarget in bundle");
}

// 3. Add "Include Ready-Made Bags" button in MarketTracker (Tse) next to "Add Bag Target"
const targetBtnOld = `t.jsxDEV("button",{onClick:()=>Ye(z.id),className:"flex items-center gap-1.5 px-3 py-1.5 bg-amber-100 text-amber-900 rounded-xl hover:bg-amber-200 transition-colors text-xs font-semibold",children:[t.jsxDEV(qr,{size:14},void 0,!1,{fileName:"/app/applet/src/components/MarketTracker.tsx",lineNumber:940,columnNumber:23},this),t.jsxDEV("span",{children:"Add Bag Target"},void 0,!1,{fileName:"/app/applet/src/components/MarketTracker.tsx",lineNumber:941,columnNumber:23},this)]},void 0,!0,{fileName:"/app/applet/src/components/MarketTracker.tsx",lineNumber:936,columnNumber:21},this)`;

const targetBtnNew = `t.jsxDEV("div",{className:"flex items-center gap-2 flex-wrap",children:[
` + targetBtnOld + `,
t.jsxDEV("button",{
  type:"button",
  onClick:()=>{
    const readyBags = (P || []).filter(m => (m.category === "Ready-Made Bags" || m.unit === "bags") && (m.stock > 0 || (m.completedQuantity > 0)));
    if (!readyBags || readyBags.length === 0) {
      alert("No ready-made bags currently in stock.");
      return;
    }
    const currentTargets = z.bagTargets || [];
    const currentNames = new Set(currentTargets.map(t => (t.bagName || "").toLowerCase().trim()));
    const unallocated = readyBags.filter(b => !currentNames.has(b.name.toLowerCase().trim()));
    if (unallocated.length === 0) {
      alert("All ready-made bags in stock are already included in this market booth targets!");
      return;
    }
    const newTargets = unallocated.map(b => ({
      id: "tgt-rm-" + Date.now() + "-" + Math.random().toString(36).substr(2, 4),
      bagName: b.name,
      targetQuantity: b.stock || 1,
      completedQuantity: b.stock || 1,
      suggestedPrice: b.retailPrice || 65,
      colorway: b.colorHex || "Studio Ready",
      notes: "Included from Ready-Made Stock (" + (b.stock || 1) + " on-hand)"
    }));
    const updated = [...currentTargets, ...newTargets];
    c(z.id, { bagTargets: updated });
    alert("✓ Successfully included " + newTargets.length + " ready-made bag models into " + z.name + " booth targets!");
  },
  className:"flex items-center gap-1.5 px-3 py-1.5 bg-stone-900 text-white rounded-xl hover:bg-stone-800 transition-colors text-xs font-semibold shadow-2xs cursor-pointer",
  title:"Add all on-hand ready-made bags to this market booth",
  children:[
    t.jsxDEV("span",{children:"🎪"}),
    t.jsxDEV("span",{children:"Include Ready-Made Bags"})
  ]
})
]})`;

if (bundle.includes(targetBtnOld)) {
  bundle = bundle.replace(targetBtnOld, targetBtnNew);
  console.log("3. Added 'Include Ready-Made Bags' button to MarketTracker!");
} else {
  console.log("3. Could not find targetBtnOld in bundle");
}

// 4. In Orders (Bse), show deposit & balance badges in order card ha = j =>
const orderCardNewBadge = `j.status==="Placed"&&t.jsxDEV("span",{className:"text-[9px] font-bold text-emerald-700 bg-emerald-100/90 px-1 py-0.5 rounded border border-emerald-200 uppercase tracking-wider shrink-0",children:"New"},void 0,!1,{fileName:"/app/applet/src/components/Orders.tsx",lineNumber:835,columnNumber:37},this),`;

const orderCardDepositBadge = orderCardNewBadge + `
(j.isDeposit || j.depositPaid || (j.balanceDue > 0)) && t.jsxDEV("div",{className:"flex items-center gap-1 flex-wrap",children:[
  (j.depositPaid || j.isDeposit) && t.jsxDEV("span",{className:"text-[9px] font-bold text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded border border-emerald-200 uppercase tracking-wider",children:["Deposit: $", Number(j.depositAmount || 0).toFixed(0)]}),
  j.balanceDue > 0 && t.jsxDEV("span",{className:"text-[9px] font-bold text-amber-900 bg-amber-100 px-1.5 py-0.5 rounded border border-amber-300 uppercase tracking-wider",children:["Balance Due: $", Number(j.balanceDue).toFixed(0)]})
]}),`;

if (bundle.includes(orderCardNewBadge)) {
  bundle = bundle.replace(orderCardNewBadge, orderCardDepositBadge);
  console.log("4. Added Deposit & Balance badges to Orders card!");
} else {
  console.log("4. Could not find orderCardNewBadge in bundle");
}

// 5. In Orders (Bse), add "Collect Balance" button when j.balanceDue > 0
const orderActionTarget = `t.jsxDEV("div",{className:"p-3 bg-stone-50 border-t border-stone-200 flex flex-col gap-2",children:[`;

const orderActionWithCollect = orderActionTarget + `
j.balanceDue > 0 && t.jsxDEV("button",{
  type:"button",
  onClick:()=>{
    const bal = Number(j.balanceDue || 0);
    const tender = prompt("Collect Remaining Balance of $" + bal.toFixed(2) + " for " + j.customerName + "\\n\\nEnter Payment Tender (CASH / SQUARE / CARD):", "SQUARE");
    if (!tender) return;
    const updNotes = ((j.notes || "") + "\\n[BALANCE COLLECTED: $" + bal.toFixed(2) + " via " + tender.toUpperCase() + " on " + new Date().toLocaleDateString() + "]").trim();
    if (window.__updateAppOrder) {
      window.__updateAppOrder(j.id, {
        balanceDue: 0,
        balancePaid: true,
        status: "Completed",
        notes: updNotes
      });
      alert("✓ Collected $" + bal.toFixed(2) + " balance! Order marked as Completed.");
    }
  },
  className:"w-full py-1.5 px-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs flex items-center justify-center gap-1 shadow-xs cursor-pointer transition-colors",
  children:[
    t.jsxDEV("span",{children:"💵"}),
    t.jsxDEV("span",{children:"Collect Balance ($" + Number(j.balanceDue).toFixed(2) + ")"})
  ]
}),`;

if (bundle.includes(orderActionTarget)) {
  bundle = bundle.replace(orderActionTarget, orderActionWithCollect);
  console.log("5. Added 'Collect Balance' button to Orders card actions!");
} else {
  console.log("5. Could not find orderActionTarget in bundle");
}

fs.writeFileSync(bundlePath, bundle, "utf8");
console.log("enhance_markets_and_orders.cjs completed successfully!");
