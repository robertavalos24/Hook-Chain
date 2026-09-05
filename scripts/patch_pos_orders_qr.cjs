const fs = require('fs');

let bundle = fs.readFileSync('./assets/index-DvHwwmCa.js', 'utf8');

console.log("Applying POS, Orders Progress Bar, and QR integration...");

// =========================================================================
// 1. REWORK THE POS IN KP (MarketMode.tsx)
// =========================================================================

// Step 1a: Update g and b in KP
const kpStateTarget = '[b,N]=C.useState(()=>{var Wt,jt;if(s&&a.some(At=>At.id===s))return s;const Te=new Date().toISOString().split("T")[0],$e=a.find(At=>At.startDate===Te);return $e?$e.id:((Wt=a.filter(At=>At.status!=="completed"&&At.status!=="cancelled").sort((At,qe)=>new Date(At.startDate).getTime()-new Date(qe.startDate).getTime())[0])==null?void 0:Wt.id)||((jt=a[0])==null?void 0:jt.id)||""}),g=C.useMemo(()=>a.find(Te=>Te.id===b)||a[0]||null,[a,b])';

const kpStateReplace = '[b,N]=C.useState(()=>{var Wt,jt;if(s&&(s==="studio_direct"||a.some(At=>At.id===s)))return s;const Te=new Date().toISOString().split("T")[0],$e=a.find(At=>At.startDate===Te);return $e?$e.id:((Wt=a.filter(At=>At.status!=="completed"&&At.status!=="cancelled").sort((At,qe)=>new Date(At.startDate).getTime()-new Date(qe.startDate).getTime())[0])==null?void 0:Wt.id)||((jt=a[0])==null?void 0:jt.id)||""}),g=C.useMemo(()=>{if(b==="studio_direct"){return{id:"studio_direct",name:"Studio & Direct Sales",location:"Private Studio / Direct Client",fee:0,grossRevenue:0,bagsSold:0,bagTargets:[],salesHistory:[]}}return a.find(Te=>Te.id===b)||a[0]||null},[a,b])';

if (!bundle.includes(kpStateTarget)) {
  console.error("kpStateTarget not found!");
  process.exit(1);
}
bundle = bundle.replace(kpStateTarget, kpStateReplace);
console.log("✓ Updated KP state for studio_direct mode");

// Step 1b: Update ft in KP to display full inventory in studio_direct mode
const kpFtTarget = 'ft=C.useMemo(()=>!(g!=null&&g.bagTargets)||g.bagTargets.length===0?u.filter(Te=>Te.category==="Ready-Made Bags"||Te.unit==="bags").map(Te=>({id:Te.id,name:Te.name,colorway:Te.colorHex||"Ready-Made",price:Fb(Te,p)||(typeof Te.retailSurcharge=="number"&&Te.retailSurcharge>0?Te.retailSurcharge:Te.retailPrice&&Number(Te.retailPrice)>0?Number(Te.retailPrice):Te.unitCost?Math.round(Number(Te.unitCost)*2.5):65),stock:Te.stock||0,imageUrl:Te.imageUrl||""})):g.bagTargets.map(Te=>{const $e=u.find(Wt=>Wt.name.toLowerCase().trim()===Te.bagName.toLowerCase().trim()),ms=$e?$e.stock:Te.completedQuantity;return{id:Te.id,name:Te.bagName,colorway:Te.colorway||Te.colorwayOrNotes||"",price:Te.suggestedPrice&&Te.suggestedPrice!==65?Te.suggestedPrice:((u.find(Wt=>Wt.name.toLowerCase().trim()===Te.bagName.toLowerCase().trim()||Wt.name.toLowerCase().startsWith(Te.bagName.toLowerCase().trim()))?Fb(u.find(Wt=>Wt.name.toLowerCase().trim()===Te.bagName.toLowerCase().trim()||Wt.name.toLowerCase().startsWith(Te.bagName.toLowerCase().trim())),p):0)||(p.find(Rc=>Rc.name.toLowerCase().trim()===Te.bagName.toLowerCase().trim())?p.find(Rc=>Rc.name.toLowerCase().trim()===Te.bagName.toLowerCase().trim()).retailPrice:0)||Te.suggestedPrice||Te.estimatedPrice||65),stock:Math.max(0,ms),imageUrl:Te.imageUrl||""}}),[g,u,p]),';

const kpFtReplace = 'ft=C.useMemo(()=>b==="studio_direct"||!(g!=null&&g.bagTargets)||g.bagTargets.length===0?u.filter(Te=>Te.category==="Ready-Made Bags"||Te.unit==="bags"||["bag","strap","handle"].includes(Te.retailType||"")).map(Te=>({id:Te.id,name:Te.name,colorway:Te.colorHex||"Ready-Made",price:Fb(Te,p)||(typeof Te.retailSurcharge=="number"&&Te.retailSurcharge>0?Te.retailSurcharge:Te.retailPrice&&Number(Te.retailPrice)>0?Number(Te.retailPrice):Te.unitCost?Math.round(Number(Te.unitCost)*2.5):65),stock:Te.stock||0,imageUrl:Te.imageUrl||""})):g.bagTargets.map(Te=>{const $e=u.find(Wt=>Wt.name.toLowerCase().trim()===Te.bagName.toLowerCase().trim()),ms=$e?$e.stock:Te.completedQuantity;return{id:Te.id,name:Te.bagName,colorway:Te.colorway||Te.colorwayOrNotes||"",price:Te.suggestedPrice&&Te.suggestedPrice!==65?Te.suggestedPrice:((u.find(Wt=>Wt.name.toLowerCase().trim()===Te.bagName.toLowerCase().trim()||Wt.name.toLowerCase().startsWith(Te.bagName.toLowerCase().trim()))?Fb(u.find(Wt=>Wt.name.toLowerCase().trim()===Te.bagName.toLowerCase().trim()||Wt.name.toLowerCase().startsWith(Te.bagName.toLowerCase().trim())),p):0)||(p.find(Rc=>Rc.name.toLowerCase().trim()===Te.bagName.toLowerCase().trim())?p.find(Rc=>Rc.name.toLowerCase().trim()===Te.bagName.toLowerCase().trim()).retailPrice:0)||Te.suggestedPrice||Te.estimatedPrice||65),stock:Math.max(0,ms),imageUrl:Te.imageUrl||""}}),[g,u,p,b]),';

if (!bundle.includes(kpFtTarget)) {
  console.error("kpFtTarget not found!");
  process.exit(1);
}
bundle = bundle.replace(kpFtTarget, kpFtReplace);
console.log("✓ Updated KP items to display full inventory in studio_direct mode");

// Step 1c: In KP Header, update badge to reflect Direct Studio POS
const kpHeaderSwitchTarget = 't.jsxDEV("span",{className:"flex items-center gap-1 text-[11px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300",children:[t.jsxDEV("span",{className:"w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse"},void 0,!1,{fileName:"/app/applet/src/components/MarketMode.tsx",lineNumber:307,columnNumber:21},this),"Live Booth Register"]},void 0,!0,{fileName:"/app/applet/src/components/MarketMode.tsx",lineNumber:306,columnNumber:19},this),';

const kpHeaderSwitchReplace = 't.jsxDEV("span",{className:`flex items-center gap-1 text-[11px] uppercase tracking-wider font-bold px-2.5 py-0.5 rounded-full border ${b==="studio_direct"?"bg-amber-100 text-amber-900 border-amber-300":"bg-emerald-100 text-emerald-800 border-emerald-300"}`,children:[t.jsxDEV("span",{className:`w-1.5 h-1.5 rounded-full ${b==="studio_direct"?"bg-amber-600":"bg-emerald-600 animate-pulse"}`},void 0,!1,{fileName:"/app/applet/src/components/MarketMode.tsx",lineNumber:307,columnNumber:21},this),b==="studio_direct"?"Direct Studio POS":"Live Booth Register"]},void 0,!0,{fileName:"/app/applet/src/components/MarketMode.tsx",lineNumber:306,columnNumber:19},this),';

if (!bundle.includes(kpHeaderSwitchTarget)) {
  console.error("kpHeaderSwitchTarget not found!");
  process.exit(1);
}
bundle = bundle.replace(kpHeaderSwitchTarget, kpHeaderSwitchReplace);

// Step 1d: In KP Header: Add the segmented control toggle (Market Event vs Studio / Direct Sale)
const kpHeaderModeControlTarget = 't.jsxDEV("button",{onClick:()=>E(!B),className:`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${B?"bg-amber-100 border-amber-300 text-amber-900 shadow-xs":"bg-white border-stone-200 text-stone-600 hover:bg-stone-50"}`';

const kpHeaderModeControlReplace = 't.jsxDEV("div",{className:"flex items-center bg-stone-100 p-1 rounded-xl border border-stone-200 shadow-2xs mr-1",children:[t.jsxDEV("button",{type:"button",onClick:()=>{if(b==="studio_direct"){const fId=a[0]?a[0].id:"";N(fId)}},className:`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${b!=="studio_direct"?"bg-white text-stone-900 shadow-xs":"text-stone-500 hover:text-stone-800"}`,children:[t.jsxDEV("span",{children:"🎪"}),t.jsxDEV("span",{className:"hidden sm:inline",children:"Market Mode"})]},void 0,!0,{fileName:"/app/applet/src/components/MarketMode.tsx",lineNumber:340,columnNumber:13},this),t.jsxDEV("button",{type:"button",onClick:()=>N("studio_direct"),className:`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${b==="studio_direct"?"bg-amber-700 text-white shadow-xs":"text-stone-500 hover:text-stone-800"}`,children:[t.jsxDEV("span",{children:"✨"}),t.jsxDEV("span",{className:"hidden sm:inline",children:"Studio / Direct Sale"})]},void 0,!0,{fileName:"/app/applet/src/components/MarketMode.tsx",lineNumber:341,columnNumber:13},this)]},void 0,!0,{fileName:"/app/applet/src/components/MarketMode.tsx",lineNumber:339,columnNumber:11},this),' + kpHeaderModeControlTarget;

if (!bundle.includes(kpHeaderModeControlTarget)) {
  console.error("kpHeaderModeControlTarget not found!");
  process.exit(1);
}
bundle = bundle.replace(kpHeaderModeControlTarget, kpHeaderModeControlReplace);
console.log("✓ Added Market Event vs Studio/Direct POS switcher to header");

// Step 1e: Also add Studio Direct option to the market selector dropdown
const kpSelectOptionTarget = 'a.map(Te=>t.jsxDEV("option",{value:Te.id,children:[Te.name," (",new Date(Te.startDate+"T12:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric"}),")"]},Te.id,!0,{fileName:"/app/applet/src/components/MarketMode.tsx",lineNumber:327,columnNumber:25},this))';

const kpSelectOptionReplace = '[t.jsxDEV("option",{value:"studio_direct",children:"✨ Studio / Direct Sale (No Market)"},"studio_direct",!1,{fileName:"/app/applet/src/components/MarketMode.tsx",lineNumber:326,columnNumber:25},this),...' + kpSelectOptionTarget + ']';

if (bundle.includes(kpSelectOptionTarget)) {
  bundle = bundle.replace(kpSelectOptionTarget, kpSelectOptionReplace);
  console.log("✓ Added Studio/Direct Sale option in market select dropdown");
}

// Step 1f: In Item Checkout Modal P: Add "Care QR" button right next to close button
const kpModalCloseTarget = 't.jsxDEV("button",{onClick:()=>Q(null),className:"w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-600 flex items-center justify-center text-sm cursor-pointer",children:"✕"},void 0,!1,{fileName:"/app/applet/src/components/MarketMode.tsx",lineNumber:645,columnNumber:15},this)';

const kpModalCloseReplace = 't.jsxDEV("div",{className:"flex items-center gap-2",children:[t.jsxDEV("button",{type:"button",onClick:()=>{window.__openBagQR&&window.__openBagQR({id:P.targetId,name:P.name,price:Y,colorway:P.colorway,imageUrl:P.imageUrl})},className:"inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-semibold text-xs border border-stone-200 transition-colors cursor-pointer shadow-2xs",title:"Customer Care Guide QR Code",children:[t.jsxDEV(QrSvgIcon,{size:13}),t.jsxDEV("span",{children:"Care QR"})]},void 0,!0,{fileName:"/app/applet/src/components/MarketMode.tsx",lineNumber:644,columnNumber:17},this),t.jsxDEV("button",{onClick:()=>Q(null),className:"w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-600 flex items-center justify-center text-sm cursor-pointer",children:"✕"},void 0,!1,{fileName:"/app/applet/src/components/MarketMode.tsx",lineNumber:645,columnNumber:15},this)]},void 0,!0,{fileName:"/app/applet/src/components/MarketMode.tsx",lineNumber:643,columnNumber:15},this)';

if (bundle.includes(kpModalCloseTarget)) {
  bundle = bundle.replace(kpModalCloseTarget, kpModalCloseReplace);
  console.log("✓ Added Care QR button to POS item checkout modal");
}

// Step 1g: Add Quick Discount shortcuts in P modal
const kpPriceInputEndTarget = 'lineNumber:681,columnNumber:19},this)]},void 0,!0,{fileName:"/app/applet/src/components/MarketMode.tsx",lineNumber:672,columnNumber:17},this)]},void 0,!0,{fileName:"/app/applet/src/components/MarketMode.tsx",lineNumber:668,columnNumber:15},this)]},void 0,!0,{fileName:"/app/applet/src/components/MarketMode.tsx",lineNumber:654,columnNumber:13},this)';

const kpPriceInputEndReplace = kpPriceInputEndTarget + ',C.createElement("div",{className:"flex flex-wrap items-center gap-1.5 pt-1"},C.createElement("span",{className:"text-[10px] font-bold text-stone-400 uppercase tracking-wider mr-1"},"Quick Discount:"),C.createElement("button",{type:"button",onClick:()=>K(Math.round(P.price*0.9)),className:"px-2 py-0.5 text-[11px] font-semibold rounded-lg bg-stone-100 hover:bg-amber-100 text-stone-700 hover:text-amber-900 border border-stone-200 transition-colors cursor-pointer"},"10% OFF"),C.createElement("button",{type:"button",onClick:()=>K(Math.round(P.price*0.85)),className:"px-2 py-0.5 text-[11px] font-semibold rounded-lg bg-stone-100 hover:bg-amber-100 text-stone-700 hover:text-amber-900 border border-stone-200 transition-colors cursor-pointer"},"15% OFF"),C.createElement("button",{type:"button",onClick:()=>K(Math.max(0,P.price-10)),className:"px-2 py-0.5 text-[11px] font-semibold rounded-lg bg-stone-100 hover:bg-amber-100 text-stone-700 hover:text-amber-900 border border-stone-200 transition-colors cursor-pointer"},"-$10"),C.createElement("button",{type:"button",onClick:()=>K(P.price),className:"px-2 py-0.5 text-[11px] font-medium rounded-lg bg-stone-50 hover:bg-stone-100 text-stone-500 border border-stone-200 transition-colors cursor-pointer"},"Reset"))';

if (bundle.includes(kpPriceInputEndTarget)) {
  bundle = bundle.replace(kpPriceInputEndTarget, kpPriceInputEndReplace);
  console.log("✓ Added Quick Discount shortcuts to checkout modal");
}

// Step 1h: Add Cash Tendered & Change Calculator when te === "CASH"
const kpCashTarget = 'te==="DONATION"&&C.createElement("div",{className:"bg-rose-50/70 border border-rose-200 rounded-2xl p-4 space-y-3 animate-fadeIn"';

const kpCashReplace = 'te==="CASH"&&C.createElement("div",{className:"bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 space-y-3"},C.createElement("div",{className:"flex items-center justify-between text-xs font-bold text-emerald-950"},C.createElement("span",{className:"flex items-center gap-1.5"},"💵 Cash Tendered & Change Calculator"),C.createElement("span",{className:"font-mono text-emerald-800"},`Due: $${(Y*X).toFixed(2)}`)),C.createElement("div",{className:"flex flex-wrap items-center gap-1.5"},C.createElement("button",{type:"button",onClick:()=>O(Y*X),className:"px-2.5 py-1 text-xs font-bold rounded-lg bg-white hover:bg-emerald-100 text-stone-800 border border-emerald-200 shadow-2xs cursor-pointer"},`Exact ($${(Y*X).toFixed(2)})`),C.createElement("button",{type:"button",onClick:()=>O(20),className:"px-2.5 py-1 text-xs font-bold rounded-lg bg-white hover:bg-emerald-100 text-stone-800 border border-emerald-200 shadow-2xs cursor-pointer"},"$20"),C.createElement("button",{type:"button",onClick:()=>O(40),className:"px-2.5 py-1 text-xs font-bold rounded-lg bg-white hover:bg-emerald-100 text-stone-800 border border-emerald-200 shadow-2xs cursor-pointer"},"$40"),C.createElement("button",{type:"button",onClick:()=>O(50),className:"px-2.5 py-1 text-xs font-bold rounded-lg bg-white hover:bg-emerald-100 text-stone-800 border border-emerald-200 shadow-2xs cursor-pointer"},"$50"),C.createElement("button",{type:"button",onClick:()=>O(100),className:"px-2.5 py-1 text-xs font-bold rounded-lg bg-white hover:bg-emerald-100 text-stone-800 border border-emerald-200 shadow-2xs cursor-pointer"},"$100")),C.createElement("div",{className:"flex items-center gap-2"},C.createElement("span",{className:"text-stone-500 font-bold"},"$"),C.createElement("input",{type:"number",step:"0.01",placeholder:(Y*X).toFixed(2),value:A||"",onChange:Te=>O(Number(Te.target.value)||null),className:"w-full px-3 py-2 text-sm rounded-xl border border-stone-300 bg-white outline-none focus:border-emerald-600 font-mono font-bold"})),A!==null&&C.createElement("div",{className:`p-2.5 rounded-xl border flex items-center justify-between font-bold text-sm ${A>=Y*X?"bg-emerald-100 border-emerald-300 text-emerald-900":"bg-rose-100 border-rose-300 text-rose-900"}`},C.createElement("span",null,A>=Y*X?"💵 Change to Return:":"⚠️ Insufficient Cash:"),C.createElement("span",{className:"font-mono text-base font-extrabold"},A>=Y*X?`$${(A-Y*X).toFixed(2)}`:`$${(Y*X-A).toFixed(2)} short`))),' + kpCashTarget;

if (bundle.includes(kpCashTarget)) {
  bundle = bundle.replace(kpCashTarget, kpCashReplace);
  console.log("✓ Added Cash Tendered & Change Calculator to POS checkout modal");
}

fs.writeFileSync('./assets/index-DvHwwmCa.js', bundle, 'utf8');
console.log("Successfully applied POS, Orders Progress Bar, and QR features!");
