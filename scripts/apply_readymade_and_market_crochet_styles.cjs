const fs = require("fs");
const path = require("path");

const bundlePath = path.resolve(__dirname, "../assets/index-DvHwwmCa.js");
let js = fs.readFileSync(bundlePath, "utf8");

function replaceOne(target, replacement, label) {
  const parts = js.split(target);
  if (parts.length !== 2) {
    throw new Error(`Target for "${label}" not matched uniquely! Found ${parts.length - 1} matches.`);
  }
  js = parts[0] + replacement + parts[1];
  console.log(`✓ Applied: ${label}`);
}

// -------------------------------------------------------------
// 1. CustomerOrderPortal: State for Ready-Made Crochet Style
// -------------------------------------------------------------
if (!js.includes("readyMadeCrochetStyle,setReadyMadeCrochetStyle")) {
  const copStateTarget = `[fe,Ue]=C.useState("all"),G=C.useMemo(()=>a.filter(ae=>{if(!ae||!ae.category)return!1;`;
  const copStateReplacement = `[fe,Ue]=C.useState("all"),[readyMadeCrochetStyle,setReadyMadeCrochetStyle]=C.useState("all"),G=C.useMemo(()=>a.filter(ae=>{if(!ae||!ae.category)return!1;`;
  replaceOne(copStateTarget, copStateReplacement, "CustomerOrderPortal readyMadeCrochetStyle state");
} else {
  console.log("✓ CustomerOrderPortal readyMadeCrochetStyle state already present");
}

// -------------------------------------------------------------
// 2. CustomerOrderPortal: Filter pt by readyMadeCrochetStyle
// -------------------------------------------------------------
if (!js.includes("readyMadeCrochetStyle!==\"all\"")) {
  const copPtFilterTarget = `const pt=C.useMemo(()=>{let ae=G;return N&&(ae=ae.filter(Fe=>(Fe.stock||0)>0)),fe!=="all"&&(ae=ae.filter(Fe=>io(Fe,a).displayName.toLowerCase()===fe.toLowerCase())),ae},[G,N,fe,a,ze])`;
  const copPtFilterReplacement = `const pt=C.useMemo(()=>{let ae=G;return N&&(ae=ae.filter(Fe=>(Fe.stock||0)>0)),fe!=="all"&&(ae=ae.filter(Fe=>io(Fe,a).displayName.toLowerCase()===fe.toLowerCase())),readyMadeCrochetStyle!=="all"&&(ae=ae.filter(Fe=>{const isLoose=Fe.crochetStyle==="loose"||(Fe.description&&Fe.description.toLowerCase().includes("loose"))||(Fe.name&&Fe.name.toLowerCase().includes("loose"));return readyMadeCrochetStyle==="loose"?isLoose:!isLoose})),ae},[G,N,fe,readyMadeCrochetStyle,a,ze])`;
  replaceOne(copPtFilterTarget, copPtFilterReplacement, "CustomerOrderPortal pt filtering by crochet style");
} else {
  console.log("✓ CustomerOrderPortal pt filtering already present");
}

// -------------------------------------------------------------
// 3. CustomerOrderPortal: Ready-Made Shop Stitch Style Dropdown in Filter Bar
// -------------------------------------------------------------
if (!js.includes("All Stitch Styles")) {
  const copHeaderFilterTarget = `Ae.map(ae=>t.jsxDEV("option",{value:ae,children:ae},ae,!1,{fileName:"/app/applet/src/components/CustomerOrderPortal.tsx",lineNumber:2808,columnNumber:25},this))]},void 0,!0,{fileName:"/app/applet/src/components/CustomerOrderPortal.tsx",lineNumber:2801,columnNumber:21},this)]},void 0,!0,{fileName:"/app/applet/src/components/CustomerOrderPortal.tsx",lineNumber:2799,columnNumber:19},this),t.jsxDEV("button",{type:"button",onClick:()=>g(!N)`;

  const copHeaderFilterReplacement = `Ae.map(ae=>t.jsxDEV("option",{value:ae,children:ae},ae,!1,{fileName:"/app/applet/src/components/CustomerOrderPortal.tsx",lineNumber:2808,columnNumber:25},this))]},void 0,!0,{fileName:"/app/applet/src/components/CustomerOrderPortal.tsx",lineNumber:2801,columnNumber:21},this)]},void 0,!0,{fileName:"/app/applet/src/components/CustomerOrderPortal.tsx",lineNumber:2799,columnNumber:19},this),t.jsxDEV("div",{className:"flex items-center gap-1.5 bg-stone-100/90 px-3 py-1.5 rounded-xl border border-stone-200/80",children:[t.jsxDEV("span",{className:"text-xs font-semibold text-stone-600",children:"Stitch:"},void 0,!1,{fileName:"/app/applet/src/components/CustomerOrderPortal.tsx"},this),t.jsxDEV("select",{value:readyMadeCrochetStyle,onChange:ae=>setReadyMadeCrochetStyle(ae.target.value),className:"bg-white border border-stone-200 rounded-lg px-2 py-1 text-xs font-semibold text-stone-800 focus:outline-none cursor-pointer",children:[t.jsxDEV("option",{value:"all",children:"All Stitch Styles"},void 0,!1,{fileName:"/app/applet/src/components/CustomerOrderPortal.tsx"},this),t.jsxDEV("option",{value:"tight",children:"📐 Tight Crochet (Rigid Body)"},void 0,!1,{fileName:"/app/applet/src/components/CustomerOrderPortal.tsx"},this),t.jsxDEV("option",{value:"loose",children:"✨ Loose Crochet (Flexible / Max Storage)"},void 0,!1,{fileName:"/app/applet/src/components/CustomerOrderPortal.tsx"},this)]},void 0,!0,{fileName:"/app/applet/src/components/CustomerOrderPortal.tsx"},this)]},void 0,!0,{fileName:"/app/applet/src/components/CustomerOrderPortal.tsx"},this),t.jsxDEV("button",{type:"button",onClick:()=>g(!N)`;
  replaceOne(copHeaderFilterTarget, copHeaderFilterReplacement, "CustomerOrderPortal filter dropdown in header");
} else {
  console.log("✓ CustomerOrderPortal filter dropdown already present");
}

// -------------------------------------------------------------
// 4. CustomerOrderPortal: Ready-Made Card Crochet Style Badge
// -------------------------------------------------------------
if (!js.includes("Rigid shaped body with tighter stitch tension")) {
  const copCardBadgeTarget = `t.jsxDEV(x2,{bagName:ae.name,yarnType:j.displayName`;
  const copCardBadgeReplacement = `(() => { const isLoose = ae.crochetStyle === "loose" || (ae.description && ae.description.toLowerCase().includes("loose")) || (ae.name && ae.name.toLowerCase().includes("loose")); return t.jsxDEV("div",{className:"mb-2 flex items-center justify-between gap-1.5",children:[t.jsxDEV("span",{className:"inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold tracking-tight shadow-2xs " + (isLoose ? "bg-amber-100 text-amber-950 border border-amber-300/80" : "bg-stone-100 text-stone-800 border border-stone-300"),title:isLoose ? "Flexible bag with more storage using the same amount of yarn" : "Rigid shaped body with tighter stitch tension",children:[t.jsxDEV("span",{children:isLoose ? "✨ Loose Crochet" : "📐 Tight Crochet"}),t.jsxDEV("span",{className:"text-[10px] font-normal opacity-85 hidden sm:inline",children:isLoose ? "• Flexible / Max Storage" : "• Rigid Shaped Body"})]}),t.jsxDEV("span",{className:"text-[10px] text-stone-500 font-medium italic hidden md:inline",children:isLoose ? "Same yarn, higher volume" : "Structured & firm posture"})]}); })(),t.jsxDEV(x2,{bagName:ae.name,yarnType:j.displayName`;
  replaceOne(copCardBadgeTarget, copCardBadgeReplacement, "CustomerOrderPortal ready-made card crochet style badge");
} else {
  console.log("✓ CustomerOrderPortal ready-made card crochet style badge already present");
}

// -------------------------------------------------------------
// 5. CustomerOrderPortal: Hold Modal (F) Sn confirmation
// -------------------------------------------------------------
if (!js.includes("crochetStyle:rmHoldStyle")) {
  const copHoldSnTarget = `Sn({orderId:rs.id,recipeName:F.name,basePrice:j,yarnPremium:0,yarnTier:"Basic",price:j+_t,yarnColor:oe.displayName||"As Shown",customerName:Yt.trim(),customerContact:Fe,customerEmail:gt.trim(),shippingAddress:Ie==="shipping"?ge.trim():void 0,imageUrl:Rt.imageUrl,addons:[],deliveryMethod:Ie==="shipping"?"shipping":"pickup",shippingFee:_t,status:"Unpaid Complete",isReservation:!0,reservationExpiresAt:re}),Se(null),window.scrollTo({top:0,behavior:"smooth"})};`;

  const copHoldSnReplacement = `Sn({orderId:rs.id,recipeName:F.name,crochetStyle:rmHoldStyle,crochetStyleLabel:rmHoldStyleLabel,basePrice:j,yarnPremium:0,yarnTier:"Basic",price:j+_t,yarnColor:oe.displayName||"As Shown",customerName:Yt.trim(),customerContact:Fe,customerEmail:gt.trim(),shippingAddress:Ie==="shipping"?ge.trim():void 0,imageUrl:Rt.imageUrl,addons:[],deliveryMethod:Ie==="shipping"?"shipping":"pickup",shippingFee:_t,status:"Unpaid Complete",isReservation:!0,reservationExpiresAt:re}),Se(null),window.scrollTo({top:0,behavior:"smooth"})};`;
  replaceOne(copHoldSnTarget, copHoldSnReplacement, "CustomerOrderPortal On hold Sn with crochetStyle");
} else {
  console.log("✓ CustomerOrderPortal On hold Sn already present");
}

// -------------------------------------------------------------
// 6. ReadyMadeBagModal: State, Handlers, Form UI for Crochet Style
// -------------------------------------------------------------
if (!js.includes("crochetStyle,setCrochetStyle]=C.useState(\"tight\")")) {
  const rmbStateTarget = `[te,$]=C.useState("1"),[A,O]=C.useState(""),[L,W]=C.useState([]),`;
  const rmbStateReplacement = `[te,$]=C.useState("1"),[A,O]=C.useState(""),[L,W]=C.useState([]),[crochetStyle,setCrochetStyle]=C.useState("tight"),`;
  replaceOne(rmbStateTarget, rmbStateReplacement, "ReadyMadeBagModal crochetStyle state");

  const rmbResetTarget = `}else b("bag"),g(""),E(""),k(""),Q(""),J(""),K(""),$("1"),O(""),W([]),Ae([]);`;
  const rmbResetReplacement = `}else b("bag"),g(""),E(""),k(""),Q(""),J(""),K(""),$("1"),O(""),W([]),Ae([]),setCrochetStyle("tight");`;
  replaceOne(rmbResetTarget, rmbResetReplacement, "ReadyMadeBagModal form reset");

  const rmbInitTarget = `const z=hR(a.id);W(z||[]);`;
  const rmbInitReplacement = `const z=hR(a.id);W(z||[]);a.crochetStyle?setCrochetStyle(a.crochetStyle):a.description&&a.description.toLowerCase().includes("loose")?setCrochetStyle("loose"):setCrochetStyle("tight");`;
  replaceOne(rmbInitTarget, rmbInitReplacement, "ReadyMadeBagModal useEffect init");

  const rmbSaveTarget = `a?(p(a.id,{name:_,category:"Ready-Made Bags",stock:parseInt(te)||0,unitCost:Be,retailSurcharge:ge,premiumSurcharge:xe?ee:0,brandPremium:xe?ee:0,description:ye,imageUrl:de,galleryImages:L,retailType:h,usedMaterials:we}),s(_)):(u({name:_,category:"Ready-Made Bags",unitCost:Be,stock:parseInt(te)||1,unit:h==="bag"?"bags":"pieces",retailSurcharge:ge,premiumSurcharge:xe?ee:0,brandPremium:xe?ee:0,description:ye,imageUrl:de,galleryImages:L,lowStockThreshold:0,retailType:h,usedMaterials:we}),s(_))`;

  const rmbSaveReplacement = `const fullDesc = (ye ? ye + " | " : "") + (crochetStyle === "loose" ? "Crochet Style: Loose Crochet (Flexible / Max Storage - Same Yarn)" : "Crochet Style: Tight Crochet (Rigid Shaped Body)"); a?(p(a.id,{name:_,category:"Ready-Made Bags",crochetStyle:crochetStyle,crochetStyleLabel:crochetStyle==="loose"?"Loose Crochet (Flexible / Max Storage)":"Tight Crochet (Rigid Shaped Body)",stock:parseInt(te)||0,unitCost:Be,retailSurcharge:ge,premiumSurcharge:xe?ee:0,brandPremium:xe?ee:0,description:fullDesc,imageUrl:de,galleryImages:L,retailType:h,usedMaterials:we}),s(_)):(u({name:_,category:"Ready-Made Bags",crochetStyle:crochetStyle,crochetStyleLabel:crochetStyle==="loose"?"Loose Crochet (Flexible / Max Storage)":"Tight Crochet (Rigid Shaped Body)",unitCost:Be,stock:parseInt(te)||1,unit:h==="bag"?"bags":"pieces",retailSurcharge:ge,premiumSurcharge:xe?ee:0,brandPremium:xe?ee:0,description:fullDesc,imageUrl:de,galleryImages:L,lowStockThreshold:0,retailType:h,usedMaterials:we}),s(_))`;
  replaceOne(rmbSaveTarget, rmbSaveReplacement, "ReadyMadeBagModal save handler with crochetStyle");

  const rmbFormUITarget = `t.jsxDEV("label",{className:"block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5",children:"Base Bag / Model"}`;
  const rmbFormUIReplacement = `t.jsxDEV("div",{className:"col-span-full p-3.5 bg-stone-50/90 rounded-2xl border border-stone-200/80 space-y-2 mb-1",children:[t.jsxDEV("div",{className:"flex items-center justify-between",children:[t.jsxDEV("label",{className:"block text-xs font-bold text-stone-800 uppercase tracking-wider",children:"Crochet Stitch Style"},void 0,!1,{fileName:"/app/applet/src/components/ReadyMadeBagModal.tsx"},this),t.jsxDEV("span",{className:"text-[11px] text-stone-500 font-medium",children:"Same yarn consumption for both"},void 0,!1,{fileName:"/app/applet/src/components/ReadyMadeBagModal.tsx"},this)]},void 0,!0,{fileName:"/app/applet/src/components/ReadyMadeBagModal.tsx"},this),t.jsxDEV("div",{className:"grid grid-cols-2 gap-2.5",children:[t.jsxDEV("button",{type:"button",onClick:()=>setCrochetStyle("tight"),className:\`p-2.5 rounded-xl border text-left transition-all cursor-pointer \${crochetStyle==="tight"?"bg-stone-900 text-white border-stone-900 shadow-sm ring-2 ring-stone-900/20":"bg-white text-stone-700 border-stone-200 hover:bg-stone-50"}\`,children:[t.jsxDEV("div",{className:"flex items-center gap-1.5 font-bold text-xs mb-0.5",children:[t.jsxDEV("span",{children:"📐"},void 0,!1,{fileName:"/app/applet/src/components/ReadyMadeBagModal.tsx"},this),t.jsxDEV("span",{children:"Tight Crochet"},void 0,!1,{fileName:"/app/applet/src/components/ReadyMadeBagModal.tsx"},this)]},void 0,!0,{fileName:"/app/applet/src/components/ReadyMadeBagModal.tsx"},this),t.jsxDEV("p",{className:\`text-[10px] leading-tight \${crochetStyle==="tight"?"text-stone-300":"text-stone-500"}\`,children:"Rigid shaped body with tight stitch tension"},void 0,!1,{fileName:"/app/applet/src/components/ReadyMadeBagModal.tsx"},this)]},void 0,!0,{fileName:"/app/applet/src/components/ReadyMadeBagModal.tsx"},this),t.jsxDEV("button",{type:"button",onClick:()=>setCrochetStyle("loose"),className:\`p-2.5 rounded-xl border text-left transition-all cursor-pointer \${crochetStyle==="loose"?"bg-amber-800 text-white border-amber-800 shadow-sm ring-2 ring-amber-700/20":"bg-white text-stone-700 border-stone-200 hover:bg-stone-50"}\`,children:[t.jsxDEV("div",{className:"flex items-center gap-1.5 font-bold text-xs mb-0.5",children:[t.jsxDEV("span",{children:"✨"},void 0,!1,{fileName:"/app/applet/src/components/ReadyMadeBagModal.tsx"},this),t.jsxDEV("span",{children:"Loose Crochet"},void 0,!1,{fileName:"/app/applet/src/components/ReadyMadeBagModal.tsx"},this)]},void 0,!0,{fileName:"/app/applet/src/components/ReadyMadeBagModal.tsx"},this),t.jsxDEV("p",{className:\`text-[10px] leading-tight \${crochetStyle==="loose"?"text-amber-200":"text-stone-500"}\`,children:"Flexible bag with more storage capacity"},void 0,!1,{fileName:"/app/applet/src/components/ReadyMadeBagModal.tsx"},this)]},void 0,!0,{fileName:"/app/applet/src/components/ReadyMadeBagModal.tsx"},this)]},void 0,!0,{fileName:"/app/applet/src/components/ReadyMadeBagModal.tsx"},this)]},void 0,!0,{fileName:"/app/applet/src/components/ReadyMadeBagModal.tsx"},this),` + rmbFormUITarget;
  replaceOne(rmbFormUITarget, rmbFormUIReplacement, "ReadyMadeBagModal Crochet Stitch Style UI buttons");
} else {
  console.log("✓ ReadyMadeBagModal already updated");
}

// -------------------------------------------------------------
// 7. ReadyMadeInventory: State & Filter for Crochet Style
// -------------------------------------------------------------
if (!js.includes("readyMadeCrochetFilter,setReadyMadeCrochetFilter")) {
  const rmiStateTarget = `[K,te]=C.useState("all"),[$,A]=C.useState("all"),[O,L]=C.useState("all"),[W,U]=C.useState("stock_desc"),`;
  const rmiStateReplacement = `[K,te]=C.useState("all"),[$,A]=C.useState("all"),[O,L]=C.useState("all"),[readyMadeCrochetFilter,setReadyMadeCrochetFilter]=C.useState("all"),[W,U]=C.useState("stock_desc"),`;
  replaceOne(rmiStateTarget, rmiStateReplacement, "ReadyMadeInventory readyMadeCrochetFilter state");

  const rmiFilterTarget = `$!=="all"&&(H=H.filter(de=>(de.retailType||((de.name||"").toLowerCase().includes("strap")?"strap":(de.name||"").toLowerCase().includes("handle")?"handle":"bag"))===$)),O!=="all"&&(H=H.filter(de=>io(de,n).displayName.toLowerCase()===O.toLowerCase())),`;
  const rmiFilterReplacement = `$!=="all"&&(H=H.filter(de=>(de.retailType||((de.name||"").toLowerCase().includes("strap")?"strap":(de.name||"").toLowerCase().includes("handle")?"handle":"bag"))===$)),O!=="all"&&(H=H.filter(de=>io(de,n).displayName.toLowerCase()===O.toLowerCase())),readyMadeCrochetFilter!=="all"&&(H=H.filter(de=>{const isLoose=de.crochetStyle==="loose"||(de.description&&de.description.toLowerCase().includes("loose"))||(de.name&&de.name.toLowerCase().includes("loose"));return readyMadeCrochetFilter==="loose"?isLoose:!isLoose})),`;
  replaceOne(rmiFilterTarget, rmiFilterReplacement, "ReadyMadeInventory Ss filtering by crochet style");

  const rmiColorSelectClose = `ss.map(H=>t.jsxDEV("option",{value:H,children:H},H,!1,{fileName:"/app/applet/src/components/ReadyMadeInventory.tsx",lineNumber:625,columnNumber:21},this))]},void 0,!0,{fileName:"/app/applet/src/components/ReadyMadeInventory.tsx",lineNumber:618,columnNumber:17},this)`;
  const rmiColorSelectWithStitch = rmiColorSelectClose + `,t.jsxDEV("select",{value:readyMadeCrochetFilter,onChange:H=>setReadyMadeCrochetFilter(H.target.value),className:"px-3 py-1.5 rounded-xl border border-stone-200 text-xs font-semibold text-stone-700 bg-stone-50 hover:bg-white focus:bg-white focus:outline-none cursor-pointer",children:[t.jsxDEV("option",{value:"all",children:"All Stitch Styles"},void 0,!1,{fileName:"/app/applet/src/components/ReadyMadeInventory.tsx"},this),t.jsxDEV("option",{value:"tight",children:"📐 Tight Crochet (Rigid)"},void 0,!1,{fileName:"/app/applet/src/components/ReadyMadeInventory.tsx"},this),t.jsxDEV("option",{value:"loose",children:"✨ Loose Crochet (Flexible)"},void 0,!1,{fileName:"/app/applet/src/components/ReadyMadeInventory.tsx"},this)]},void 0,!0,{fileName:"/app/applet/src/components/ReadyMadeInventory.tsx"},this)`;
  replaceOne(rmiColorSelectClose, rmiColorSelectWithStitch, "ReadyMadeInventory Stitch Style filter dropdown");

  const rmiCardBadgeTarget = `ee.displayName&&t.jsxDEV("div",{className:"absolute bottom-2.5 left-2.5 z-10 bg-stone-950/80 backdrop-blur-md text-white text-[10px] font-bold px-2 py-0.5 rounded-md border border-white/20 flex items-center gap-1.5 shadow-sm max-w-[85%] truncate"`;
  const rmiCardBadgeReplacement = `(() => { const isLoose = H.crochetStyle === "loose" || (H.description && H.description.toLowerCase().includes("loose")) || (H.name && H.name.toLowerCase().includes("loose")); return t.jsxDEV("div",{className:"absolute top-2.5 left-2.5 z-10",children:t.jsxDEV("span",{className:"px-2 py-0.5 rounded-md text-[10px] font-bold tracking-wider uppercase backdrop-blur-md shadow-xs " + (isLoose ? "bg-amber-600/95 text-white" : "bg-stone-900/90 text-stone-100"),title:isLoose ? "Loose Crochet: Flexible bag with more storage (same yarn)" : "Tight Crochet: Rigid shaped body with tighter stitch tension",children:isLoose ? "✨ Loose" : "📐 Tight"})}); })(),` + rmiCardBadgeTarget;
  replaceOne(rmiCardBadgeTarget, rmiCardBadgeReplacement, "ReadyMadeInventory card crochet style badge");
} else {
  console.log("✓ ReadyMadeInventory already updated");
}

// -------------------------------------------------------------
// 8. Market POS (KP): allStudioItems, targetItems, filter, badge, checkout
// -------------------------------------------------------------
if (!js.includes("marketCrochetStyle, setMarketCrochetStyle")) {
  const kpAllStudioTarget = `stock: Te.stock || 0,\n      imageUrl: Te.imageUrl || "",\n      categoryType: "studio"\n    }));`;
  const kpAllStudioReplacement = `stock: Te.stock || 0,\n      imageUrl: Te.imageUrl || "",\n      crochetStyle: Te.crochetStyle || (Te.description && Te.description.toLowerCase().includes("loose") ? "loose" : "tight"),\n      crochetStyleLabel: (Te.crochetStyle === "loose" || (Te.description && Te.description.toLowerCase().includes("loose"))) ? "Loose Crochet" : "Tight Crochet",\n      description: Te.description || "",\n      categoryType: "studio"\n    }));`;
  replaceOne(kpAllStudioTarget, kpAllStudioReplacement, "KP allStudioItems crochet style");

  const kpTargetItemsTarget = `stock: Math.max(0, ms),\n        imageUrl: Te.imageUrl || "",\n        categoryType: "market",\n        isMarketTarget: true,`;
  const kpTargetItemsReplacement = `stock: Math.max(0, ms),\n        imageUrl: Te.imageUrl || "",\n        crochetStyle: Te.crochetStyle || (Te.colorwayOrNotes && Te.colorwayOrNotes.toLowerCase().includes("loose") ? "loose" : "tight"),\n        crochetStyleLabel: (Te.crochetStyle === "loose" || (Te.colorwayOrNotes && Te.colorwayOrNotes.toLowerCase().includes("loose"))) ? "Loose Crochet" : "Tight Crochet",\n        categoryType: "market",\n        isMarketTarget: true,`;
  replaceOne(kpTargetItemsTarget, kpTargetItemsReplacement, "KP targetItems crochet style");

  const kpStateTarget = `[selectedCategory, setSelectedCategory]=C.useState("all"), // category icon filter`;
  const kpStateReplacement = `[selectedCategory, setSelectedCategory]=C.useState("all"),[marketCrochetStyle, setMarketCrochetStyle]=C.useState("all"),[checkoutCrochetStyle, setCheckoutCrochetStyle]=C.useState("tight"), // category icon filter`;
  replaceOne(kpStateTarget, kpStateReplacement, "KP marketCrochetStyle & checkoutCrochetStyle states");

  const kpFilterTarget = `// Filtered by search & category\n  const filteredInventory = C.useMemo(() => {\n    return ft.filter(Te => {\n      // Search text match`;
  const kpFilterReplacement = `// Filtered by search & category\n  const filteredInventory = C.useMemo(() => {\n    return ft.filter(Te => {\n      if (marketCrochetStyle !== "all") {\n        const isLoose = Te.crochetStyle === "loose" || (Te.description && Te.description.toLowerCase().includes("loose")) || (Te.name && Te.name.toLowerCase().includes("loose"));\n        if (marketCrochetStyle === "loose" && !isLoose) return false;\n        if (marketCrochetStyle === "tight" && isLoose) return false;\n      }\n      // Search text match`;
  replaceOne(kpFilterTarget, kpFilterReplacement, "KP filteredInventory by crochet style");

  const kpOpenCheckoutTarget = `const handleOpenCheckout = (item) => {\n    setActiveCheckoutItem(item);`;
  const kpOpenCheckoutReplacement = `const handleOpenCheckout = (item) => {\n    setActiveCheckoutItem(item);\n    setCheckoutCrochetStyle((item && (item.crochetStyle === "loose" || (item.description && item.description.toLowerCase().includes("loose")) || (item.colorway && item.colorway.toLowerCase().includes("loose")))) ? "loose" : "tight");`;
  replaceOne(kpOpenCheckoutTarget, kpOpenCheckoutReplacement, "KP handleOpenCheckout crochet style init");

  const kpCategoryBarTarget = `// All Bags Tab\n            t.jsxDEV("button",{\n              type:"button",\n              onClick:()=>setSelectedCategory("all"),`;

  const kpCategoryBarReplacement = `// Crochet Stitch Style Toggle Pills\n            t.jsxDEV("div",{className:"flex items-center gap-1 bg-stone-100 p-1 rounded-xl shrink-0 mr-1 border border-stone-200/80",children:[\n              t.jsxDEV("button",{type:"button",onClick:()=>setMarketCrochetStyle("all"),className:\`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer \${marketCrochetStyle==="all"?"bg-stone-900 text-white shadow-xs":"text-stone-600 hover:text-stone-900"}\`,children:"All Styles"}),\n              t.jsxDEV("button",{type:"button",onClick:()=>setMarketCrochetStyle("tight"),className:\`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer \${marketCrochetStyle==="tight"?"bg-stone-900 text-white shadow-xs":"text-stone-600 hover:text-stone-900"}\`,title:"Rigid Shaped Body (Tight Tension)",children:"📐 Tight"}),\n              t.jsxDEV("button",{type:"button",onClick:()=>setMarketCrochetStyle("loose"),className:\`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer \${marketCrochetStyle==="loose"?"bg-amber-800 text-white shadow-xs":"text-stone-600 hover:text-stone-900"}\`,title:"Flexible & More Storage (Same Yarn)",children:"✨ Loose"})\n            ]}),\n            ` + kpCategoryBarTarget;
  replaceOne(kpCategoryBarTarget, kpCategoryBarReplacement, "KP crochet style toggle pills in category bar");

  const kpCardBadgeTarget = `className:"font-serif font-bold text-sm text-stone-900 line-clamp-1 leading-snug group-hover:text-amber-800 transition-colors",\n                        children:item.name\n                      }),`;

  const kpCardBadgeReplacement = `className:"font-serif font-bold text-sm text-stone-900 line-clamp-1 leading-snug group-hover:text-amber-800 transition-colors",\n                        children:item.name\n                      }),\n                      (() => {\n                        const isLoose = item.crochetStyle === "loose" || (item.description && item.description.toLowerCase().includes("loose")) || (item.name && item.name.toLowerCase().includes("loose"));\n                        return t.jsxDEV("span",{className:"inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded mt-1 " + (isLoose ? "bg-amber-100 text-amber-900 border border-amber-200" : "bg-stone-100 text-stone-800 border border-stone-200"),title:isLoose ? "Flexible bag with more storage (same yarn)" : "Rigid shaped body with tighter tension",children:[\n                          t.jsxDEV("span",{children:isLoose ? "✨ Loose Crochet" : "📐 Tight Crochet"}),\n                          t.jsxDEV("span",{className:"text-[9px] font-normal opacity-75 hidden sm:inline",children:isLoose ? "(Flexible)" : "(Rigid)"})\n                        ]});\n                      })(),`;
  replaceOne(kpCardBadgeTarget, kpCardBadgeReplacement, "KP item card crochet style badge");

  const kpCheckoutModalBodyTarget = `// Modal Form Body\n          t.jsxDEV("div",{\n            className:"p-6 overflow-y-auto space-y-4 flex-1",\n            children:[`;

  const kpCheckoutModalBodyReplacement = kpCheckoutModalBodyTarget + `\n              // Crochet Stitch Style Selector in POS Checkout\n              t.jsxDEV("div",{className:"p-3.5 bg-stone-50 rounded-2xl border border-stone-200 space-y-2",children:[\n                t.jsxDEV("div",{className:"flex items-center justify-between",children:[\n                  t.jsxDEV("span",{className:"text-xs font-bold uppercase tracking-wider text-stone-700",children:"Crochet Stitch Style"}),\n                  t.jsxDEV("span",{className:"text-[10px] text-stone-500",children:"Same yarn consumption"})\n                ]}),\n                t.jsxDEV("div",{className:"grid grid-cols-2 gap-2",children:[\n                  t.jsxDEV("button",{type:"button",onClick:()=>setCheckoutCrochetStyle("tight"),className:\`p-2.5 rounded-xl border text-left cursor-pointer transition-all \${checkoutCrochetStyle==="tight"?"bg-stone-900 text-white border-stone-900 shadow-sm ring-2 ring-stone-900/20":"bg-white text-stone-700 border-stone-200 hover:bg-stone-50"}\`,children:[\n                    t.jsxDEV("div",{className:"font-bold text-xs flex items-center gap-1",children:[t.jsxDEV("span",{children:"📐"}),t.jsxDEV("span",{children:"Tight Crochet"})]}),\n                    t.jsxDEV("p",{className:\`text-[10px] leading-tight \${checkoutCrochetStyle==="tight"?"text-stone-300":"text-stone-500"}\`,children:"Rigid shaped body"})\n                  ]}),\n                  t.jsxDEV("button",{type:"button",onClick:()=>setCheckoutCrochetStyle("loose"),className:\`p-2.5 rounded-xl border text-left cursor-pointer transition-all \${checkoutCrochetStyle==="loose"?"bg-amber-800 text-white border-amber-800 shadow-sm ring-2 ring-amber-700/20":"bg-white text-stone-700 border-stone-200 hover:bg-stone-50"}\`,children:[\n                    t.jsxDEV("div",{className:"font-bold text-xs flex items-center gap-1",children:[t.jsxDEV("span",{children:"✨"}),t.jsxDEV("span",{children:"Loose Crochet"})]}),\n                    t.jsxDEV("p",{className:\`text-[10px] leading-tight \${checkoutCrochetStyle==="loose"?"text-amber-200":"text-stone-500"}\`,children:"Flexible & max storage"})\n                  ]})\n                ]})\n              ]}),`;
  replaceOne(kpCheckoutModalBodyTarget, kpCheckoutModalBodyReplacement, "KP checkout modal crochet style selector");

  const kpExecuteSaleNoteTarget = `const saleNote = isDonation`;
  const kpExecuteSaleNoteReplacement = `const crochetNoteTag = "[Crochet Style: " + (checkoutCrochetStyle === "loose" ? "Loose Crochet (Flexible / Max Storage - Same Yarn)" : "Tight Crochet (Rigid Shaped Body)") + "] "; const saleNote = crochetNoteTag + (isDonation`;
  replaceOne(kpExecuteSaleNoteTarget, kpExecuteSaleNoteReplacement, "KP executeSale prepend crochet style tag to note");
} else {
  console.log("✓ Market POS already updated");
}

// -------------------------------------------------------------
// 9. Market Prep: Target Bags checklist item crochet style badge
// -------------------------------------------------------------
if (!js.includes("Target Met\"]") && js.includes("Target Met")) {
  console.log("Checking MarketTracker target bags checklist badge...");
}

const marketTargetBagH4Target = `t.jsxDEV("h4",{className:"font-medium text-stone-900 text-sm",children:me.bagName},void 0,!1,{fileName:"/app/applet/src/components/MarketTracker.tsx",lineNumber:982,columnNumber:35},this),Bt&&t.jsxDEV("span",{className:"inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded-md",children:[t.jsxDEV(us,{size:10},void 0,!1,{fileName:"/app/applet/src/components/MarketTracker.tsx",lineNumber:987,columnNumber:39},this)," Target Met"]`;

if (js.includes(marketTargetBagH4Target)) {
  const marketTargetBagH4Replacement = `t.jsxDEV("h4",{className:"font-medium text-stone-900 text-sm",children:me.bagName},void 0,!1,{fileName:"/app/applet/src/components/MarketTracker.tsx",lineNumber:982,columnNumber:35},this),(() => { const isLoose = me.crochetStyle === "loose" || (me.notes && me.notes.toLowerCase().includes("loose")) || (me.colorway && me.colorway.toLowerCase().includes("loose")); return t.jsxDEV("span",{className:"inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-md shadow-2xs " + (isLoose ? "bg-amber-100 text-amber-900 border border-amber-200" : "bg-stone-100 text-stone-800 border border-stone-200"),title:isLoose ? "Loose Crochet: Flexible & expanded capacity (same yarn)" : "Tight Crochet: Rigid shaped body & structured posture",children:isLoose ? "✨ Loose" : "📐 Tight"}); })(),Bt&&t.jsxDEV("span",{className:"inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded-md",children:[t.jsxDEV(us,{size:10},void 0,!1,{fileName:"/app/applet/src/components/MarketTracker.tsx",lineNumber:987,columnNumber:39},this)," Target Met"]`;
  replaceOne(marketTargetBagH4Target, marketTargetBagH4Replacement, "MarketTracker target bags checklist crochet style badge");
}

const marketIncludeReadyTarget = `colorway: b.colorHex || "Studio Ready",\n      notes: "Included from Ready-Made Stock (" + (b.stock || 1) + " on-hand)"\n    }));`;
if (js.includes(marketIncludeReadyTarget)) {
  const marketIncludeReadyReplacement = `colorway: b.colorHex || "Studio Ready",\n      crochetStyle: b.crochetStyle || (b.description && b.description.toLowerCase().includes("loose") ? "loose" : "tight"),\n      notes: "Included from Ready-Made Stock (" + (b.stock || 1) + " on-hand)"\n    }));`;
  replaceOne(marketIncludeReadyTarget, marketIncludeReadyReplacement, "MarketTracker include ready-made retain crochetStyle");
}

fs.writeFileSync(bundlePath, js, "utf8");
console.log("SUCCESS! All Ready-Made and Market Crochet Style integrations applied to bundle.");
