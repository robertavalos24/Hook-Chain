const fs = require("fs");
const path = require("path");

const bundlePath = path.join(__dirname, "../assets/index-DvHwwmCa.js");
let js = fs.readFileSync(bundlePath, "utf8");

function replaceOne(source, target, replacement, label) {
  const count = source.split(target).length - 1;
  if (count === 0) {
    console.error(`[ERROR] Target not found for: ${label}`);
    process.exit(1);
  }
  if (count > 1) {
    console.error(`[ERROR] Target matches ${count} times (expected 1) for: ${label}`);
    process.exit(1);
  }
  console.log(`[OK] Successfully matched 1 instance of: ${label}`);
  return source.replace(target, replacement);
}

// 1. Enhanced qi function to clean color names of any appended crochet style or "(Same yarn)" text
const qiTarget = `function qi(n){return n?n.replace(/^.*?-/i,"").replace(/\\s*\\(.*?\\)/g,"").replace(/\\s*yarn/gi,"").trim():"Standard"}`;
const qiReplacement = `function qi(n){if(!n)return"Standard";const cleaned=n.split("|")[0].replace(/crochet\\s*style.*$/i,"").replace(/\\(same.*?\\)/gi,"").replace(/\\s*\\(.*?\\)/g,"").replace(/^.*?-/i,"").replace(/\\s*yarn/gi,"").trim();return cleaned||"Standard"}`;
js = replaceOne(js, qiTarget, qiReplacement, "enhanced qi function");

// 2. Unify top-left badges in ReadyMadeInventory to eliminate overlap
const badgeBlockTarget = `className:"absolute top-2.5 left-2.5 z-10 flex flex-col gap-1",children:Nt?t.jsxDEV("span",{className:"inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-500 text-stone-950 shadow-2xs border border-amber-400",children:[t.jsxDEV(Ca,{size:10,className:"stroke-[2.5]"},void 0,!1,{fileName:"/app/applet/src/components/ReadyMadeInventory.tsx",lineNumber:742,columnNumber:23},this)," 48h Hold: ",Nt.details.formattedRemaining]},void 0,!0,{fileName:"/app/applet/src/components/ReadyMadeInventory.tsx",lineNumber:741,columnNumber:21},this):Ze?t.jsxDEV("span",{className:"inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-rose-600 text-white shadow-2xs",children:"Sold Out"},void 0,!1,{fileName:"/app/applet/src/components/ReadyMadeInventory.tsx",lineNumber:745,columnNumber:21},this):t.jsxDEV("span",{className:"inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-emerald-600 text-white shadow-2xs",children:[t.jsxDEV(us,{size:10,className:"stroke-[3]"},void 0,!1,{fileName:"/app/applet/src/components/ReadyMadeInventory.tsx",lineNumber:750,columnNumber:23},this)," ",xe," Available"]},void 0,!0,{fileName:"/app/applet/src/components/ReadyMadeInventory.tsx",lineNumber:749,columnNumber:21},this)},void 0,!1,{fileName:"/app/applet/src/components/ReadyMadeInventory.tsx",lineNumber:739,columnNumber:17},this),(() => { const isLoose = H.crochetStyle === "loose" || (H.description && H.description.toLowerCase().includes("loose")) || (H.name && H.name.toLowerCase().includes("loose")); return t.jsxDEV("div",{className:"absolute top-2.5 left-2.5 z-10",children:t.jsxDEV("span",{className:"px-2 py-0.5 rounded-md text-[10px] font-bold tracking-wider uppercase backdrop-blur-md shadow-xs " + (isLoose ? "bg-amber-600/95 text-white" : "bg-stone-900/90 text-stone-100"),title:isLoose ? "Loose Crochet: Flexible bag with more storage (same yarn)" : "Tight Crochet: Rigid shaped body with tighter stitch tension",children:isLoose ? "✨ Loose" : "📐 Tight"})}); })(),`;

const badgeBlockReplacement = `(() => { const isLoose = H.crochetStyle === "loose" || (H.description && H.description.toLowerCase().includes("loose")) || (H.name && H.name.toLowerCase().includes("loose")); return t.jsxDEV("div",{className:"absolute top-2.5 left-2.5 z-10 flex flex-col items-start gap-1 max-w-[calc(100%-80px)] pointer-events-none",children:[Nt?t.jsxDEV("span",{className:"inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-500 text-stone-950 shadow-2xs border border-amber-400 whitespace-nowrap",children:[t.jsxDEV(Ca,{size:10,className:"stroke-[2.5]"},void 0,!1,{fileName:"/app/applet/src/components/ReadyMadeInventory.tsx",lineNumber:742,columnNumber:23},this)," 48h Hold: ",Nt.details.formattedRemaining]},void 0,!0,{fileName:"/app/applet/src/components/ReadyMadeInventory.tsx",lineNumber:741,columnNumber:21},this):Ze?t.jsxDEV("span",{className:"inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-rose-600 text-white shadow-2xs whitespace-nowrap",children:"Sold Out"},void 0,!1,{fileName:"/app/applet/src/components/ReadyMadeInventory.tsx",lineNumber:745,columnNumber:21},this):t.jsxDEV("span",{className:"inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-emerald-600 text-white shadow-2xs whitespace-nowrap",children:[t.jsxDEV(us,{size:10,className:"stroke-[3]"},void 0,!1,{fileName:"/app/applet/src/components/ReadyMadeInventory.tsx",lineNumber:750,columnNumber:23},this)," ",xe," Available"]},void 0,!0,{fileName:"/app/applet/src/components/ReadyMadeInventory.tsx",lineNumber:749,columnNumber:21},this),t.jsxDEV("span",{className:"inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold tracking-wider uppercase backdrop-blur-md shadow-xs whitespace-nowrap " + (isLoose ? "bg-amber-600 text-white border border-amber-400/40" : "bg-stone-900 text-stone-100 border border-white/20"),title:isLoose ? "Loose Crochet: Flexible bag with more storage (same yarn)" : "Tight Crochet: Rigid shaped body with tighter stitch tension",children:isLoose ? "✨ Loose" : "📐 Tight"})]}); })(),`;

js = replaceOne(js, badgeBlockTarget, badgeBlockReplacement, "unified top-left badges");

// 3. Clean color swatch displayName in ReadyMadeInventory to prevent overflow and "(Same)" truncation
const swatchChildTarget = `t.jsxDEV("span",{className:"truncate",children:ee.displayName},void 0,!1,{fileName:"/app/applet/src/components/ReadyMadeInventory.tsx",lineNumber:762,columnNumber:21},this)`;
const swatchChildReplacement = `t.jsxDEV("span",{className:"truncate",children:((ee.displayName||"").split("|")[0].replace(/crochet\\s*style.*$/i,"").replace(/\\(same.*?\\)/gi,"").replace(/\\s*\\(.*?\\)/g,"").trim()||"As Shown")},void 0,!1,{fileName:"/app/applet/src/components/ReadyMadeInventory.tsx",lineNumber:762,columnNumber:21},this)`;
js = replaceOne(js, swatchChildTarget, swatchChildReplacement, "clean color swatch display name");

// 4. Responsive filter toolbar in ReadyMadeInventory
const filterRowTarget = `className:"flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between pt-3 border-t border-stone-100",children:[t.jsxDEV("div",{className:"flex items-center gap-1 bg-stone-100/80 p-1 rounded-xl shrink-0 overflow-x-auto border border-stone-200/40"`;
const filterRowReplacement = `className:"flex flex-col xl:flex-row gap-3 items-stretch xl:items-center justify-between pt-3 border-t border-stone-100 w-full max-w-full",children:[t.jsxDEV("div",{className:"flex items-center gap-1 bg-stone-100/80 p-1 rounded-xl max-w-full overflow-x-auto scrollbar-none border border-stone-200/40"`;
js = replaceOne(js, filterRowTarget, filterRowReplacement, "responsive filter toolbar row");

const filterSecondaryTarget = `t.jsxDEV("div",{className:"flex items-center gap-3 shrink-0 flex-wrap",children:[ss.length>0&&t.jsxDEV("div",{className:"flex items-center gap-1.5"`;
const filterSecondaryReplacement = `t.jsxDEV("div",{className:"flex items-center gap-2.5 flex-wrap max-w-full",children:[ss.length>0&&t.jsxDEV("div",{className:"flex items-center gap-1.5"`;
js = replaceOne(js, filterSecondaryTarget, filterSecondaryReplacement, "responsive secondary filter row");

fs.writeFileSync(bundlePath, js, "utf8");
console.log("Successfully patched assets/index-DvHwwmCa.js!");
