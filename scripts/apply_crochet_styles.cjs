const fs = require('fs');
const path = require('path');

const bundlePath = path.join(process.cwd(), 'assets/index-DvHwwmCa.js');
let code = fs.readFileSync(bundlePath, 'utf8');
console.log("Original bundle length:", code.length);

function replaceUnique(target, replacement, description) {
  const count = code.split(target).length - 1;
  if (count !== 1) {
    throw new Error(`Replacement failed for [${description}]: expected 1 occurrence, found ${count}`);
  }
  code = code.replace(target, replacement);
  console.log(`✓ Applied: ${description}`);
}

// ----------------------------------------------------------------------
// 1. CustomerOrderPortal (J9): State declarations
// ----------------------------------------------------------------------
const j9StateTarget = `[Re,ft]=C.useState(""),[Ve,yt]=C.useState(""),[rt,xt]=C.useState("handle"),[lt,Dt]=C.useState(!1),[bt,Ft]=C.useState(!1)`;

const j9StateReplacement = `[Re,ft]=C.useState(""),[Ve,yt]=C.useState(""),[rt,xt]=C.useState("handle"),[lt,Dt]=C.useState(!1),[bt,Ft]=C.useState(!1),[crochetStyle,setCrochetStyleState]=C.useState(()=>{return(typeof window!=="undefined"&&window.__hcCrochetStyle)||"tight"}),setCrochetStyle=v=>{setCrochetStyleState(v);if(typeof window!=="undefined")window.__hcCrochetStyle=v;}`;

replaceUnique(j9StateTarget, j9StateReplacement, "CustomerOrderPortal crochetStyle state declarations");

// ----------------------------------------------------------------------
// 2. CustomerOrderPortal (J9): Step 2 Crochet Stitch Style Selector
// ----------------------------------------------------------------------
const step2ButtonsTarget = `t.jsxDEV("div",{className:"mt-8 flex justify-between items-center border-t border-stone-200 pt-6",children:[t.jsxDEV(Vn.button,{whileHover:{scale:1.02},whileTap:{scale:.98},layout:!0,type:"button",onClick:()=>{window.scrollTo({top:0,behavior:"smooth"}),L(1)},className:"px-5 py-3 rounded-xl font-bold text-stone-600 hover:bg-stone-200 bg-stone-100 transition-colors",children:"← Back"}`;

const crochetSelectorCode = `t.jsxDEV("section",{className:"mt-8 bg-white rounded-2xl p-5 sm:p-7 border border-stone-200 shadow-sm space-y-4",children:[
  t.jsxDEV("div",{className:"flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-stone-100 pb-4",children:[
    t.jsxDEV("div",{children:[
      t.jsxDEV("div",{className:"flex items-center gap-2",children:[
        t.jsxDEV("span",{className:"text-xl",children:"🪡"},void 0,!1),
        t.jsxDEV("h3",{className:"text-lg font-serif font-bold text-stone-900",children:"Crochet Stitch & Body Structure Style"},void 0,!1),
        t.jsxDEV("span",{className:"text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700 border border-stone-200",children:"2 Stitch Styles"},void 0,!1)
      ]},void 0,!0),
      t.jsxDEV("p",{className:"text-xs text-stone-500 mt-1",children:"Choose your preferred stitch tension and silhouette. Both styles utilize the exact same amount of artisan yarn."},void 0,!1)
    ]},void 0,!0),
    t.jsxDEV("span",{className:"text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 self-start sm:self-auto",children:"Included Choice ($0)"},void 0,!1)
  ]},void 0,!0),
  t.jsxDEV("div",{className:"grid grid-cols-1 md:grid-cols-2 gap-4 pt-1",children:[
    t.jsxDEV("button",{
      type:"button",
      onClick:()=>setCrochetStyle("tight"),
      className:"relative text-left p-5 rounded-xl border-2 transition-all cursor-pointer flex flex-col justify-between " + (crochetStyle==="tight"?"border-stone-900 bg-stone-50 shadow-xs ring-2 ring-stone-900/10":"border-stone-200 bg-white hover:border-stone-300 hover:bg-stone-50/50"),
      children:[
        t.jsxDEV("div",{className:"flex items-start justify-between gap-3 mb-2",children:[
          t.jsxDEV("div",{className:"flex items-center gap-2.5",children:[
            t.jsxDEV("div",{className:"w-9 h-9 rounded-lg bg-stone-200/80 text-stone-800 flex items-center justify-center font-bold text-base",children:"📐"},void 0,!1),
            t.jsxDEV("div",{children:[
              t.jsxDEV("h4",{className:"font-bold text-stone-900 text-base leading-snug",children:"Tight Crochet"},void 0,!1),
              t.jsxDEV("span",{className:"inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-stone-200 text-stone-800 mt-0.5",children:"Rigid Shaped Body"},void 0,!1)
            ]},void 0,!0)
          ]},void 0,!0),
          t.jsxDEV("div",{className:"w-5 h-5 rounded-full flex items-center justify-center border text-xs font-bold shrink-0 " + (crochetStyle==="tight"?"bg-stone-900 text-white border-stone-900":"border-stone-300 text-transparent"),children:"✓"},void 0,!1)
        ]},void 0,!0),
        t.jsxDEV("p",{className:"text-xs text-stone-600 leading-relaxed mt-2",children:"Offers a more rigid, structured shaped body since the stitch is much tighter. Holds its crisp geometric silhouette firmly and stands upright with tailored posture."},void 0,!1),
        t.jsxDEV("div",{className:"mt-4 pt-3 border-t border-stone-200/70 flex items-center justify-between text-[11px] font-medium text-stone-500",children:[
          t.jsxDEV("span",{children:"Firm Posture & Structured Body"},void 0,!1),
          t.jsxDEV("span",{className:"font-semibold text-stone-700",children:"Same Yarn Amount"},void 0,!1)
        ]},void 0,!0)
      ]
    },void 0,!0),
    t.jsxDEV("button",{
      type:"button",
      onClick:()=>setCrochetStyle("loose"),
      className:"relative text-left p-5 rounded-xl border-2 transition-all cursor-pointer flex flex-col justify-between " + (crochetStyle==="loose"?"border-amber-700 bg-amber-50/70 shadow-xs ring-2 ring-amber-700/15":"border-stone-200 bg-white hover:border-amber-300 hover:bg-stone-50/50"),
      children:[
        t.jsxDEV("div",{className:"flex items-start justify-between gap-3 mb-2",children:[
          t.jsxDEV("div",{className:"flex items-center gap-2.5",children:[
            t.jsxDEV("div",{className:"w-9 h-9 rounded-lg bg-amber-200/80 text-amber-900 flex items-center justify-center font-bold text-base",children:"✨"},void 0,!1),
            t.jsxDEV("div",{children:[
              t.jsxDEV("h4",{className:"font-bold text-stone-900 text-base leading-snug",children:"Loose Crochet"},void 0,!1),
              t.jsxDEV("span",{className:"inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-200 text-amber-900 mt-0.5",children:"Flexible & More Storage"},void 0,!1)
            ]},void 0,!0)
          ]},void 0,!0),
          t.jsxDEV("div",{className:"w-5 h-5 rounded-full flex items-center justify-center border text-xs font-bold shrink-0 " + (crochetStyle==="loose"?"bg-amber-800 text-white border-amber-800":"border-stone-300 text-transparent"),children:"✓"},void 0,!1)
        ]},void 0,!0),
        t.jsxDEV("p",{className:"text-xs text-stone-600 leading-relaxed mt-2",children:"Offers a flexible bag with more storage using the same amount of yarn. Relaxed stitch tension creates a pliable, expanding body that flexes to carry more everyday essentials."},void 0,!1),
        t.jsxDEV("div",{className:"mt-4 pt-3 border-t border-amber-200/70 flex items-center justify-between text-[11px] font-medium text-amber-900",children:[
          t.jsxDEV("span",{children:"Expanded Flexibility & Capacity"},void 0,!1),
          t.jsxDEV("span",{className:"font-semibold text-amber-950",children:"Same Yarn Amount"},void 0,!1)
        ]},void 0,!0)
      ]
    },void 0,!0)
  ]},void 0,!0)
]},void 0,!0),` + step2ButtonsTarget;

replaceUnique(step2ButtonsTarget, crochetSelectorCode, "CustomerOrderPortal Step 2 Crochet Stitch Style Selector");

// ----------------------------------------------------------------------
// 3. CustomerOrderPortal (J9): Sticky Summary Sidebar Crochet Style Row
// ----------------------------------------------------------------------
const stickySummaryTarget = `t.jsxDEV("div",{className:"flex justify-between items-center text-stone-600 dark:text-stone-400",children:[t.jsxDEV("span",{children:"Base Bag Model"}`;

const stickySummaryReplacement = `t.jsxDEV("div",{className:"flex justify-between items-center text-stone-600 dark:text-stone-400 py-0.5 border-b border-stone-200/40 dark:border-stone-700/40 text-xs",children:[t.jsxDEV("span",{children:"Crochet Style"}),t.jsxDEV("span",{className:"font-bold " + (crochetStyle==="loose"?"text-amber-700":"text-stone-900 dark:text-stone-100"),children:crochetStyle==="loose"?"✨ Loose (Max Storage)":"📐 Tight (Rigid Body)"})]},void 0,!0),` + stickySummaryTarget;

replaceUnique(stickySummaryTarget, stickySummaryReplacement, "Sticky summary sidebar Crochet Style row");

// ----------------------------------------------------------------------
// 4. CustomerOrderPortal (J9): Step 4 Review Color Row (add stitch style)
// ----------------------------------------------------------------------
const step4ReviewTarget = `t.jsxDEV("p",{className:"text-xs text-stone-500 mt-0.5",children:["Color: ",Hn]}`;

const step4ReviewReplacement = `t.jsxDEV("p",{className:"text-xs text-stone-500 mt-0.5",children:["Color: ",Hn]}),t.jsxDEV("div",{className:"mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold " + (crochetStyle==="loose"?"bg-amber-100 text-amber-900 border border-amber-300":"bg-stone-200 text-stone-900 border border-stone-300"),children:[t.jsxDEV("span",{children:crochetStyle==="loose"?"✨ Loose Crochet":"📐 Tight Crochet"}),t.jsxDEV("span",{className:"font-medium opacity-80 text-[11px]",children:crochetStyle==="loose"?"(Flexible • More Storage - Same Yarn)":"(Rigid Shaped Body • Tight Stitch)"})]}`;

replaceUnique(step4ReviewTarget, step4ReviewReplacement, "Step 4 Review Crochet Style badge");

// ----------------------------------------------------------------------
// 5. CustomerOrderPortal (J9): Order Submission in ha
// ----------------------------------------------------------------------
const haRePushTarget = `re.push(\`Yarn Tier: \${j}\`);let oe=re.join(" | ");`;

const haRePushReplacement = `const hcStyle = (typeof crochetStyle !== "undefined" ? crochetStyle : (typeof window !== "undefined" && window.__hcCrochetStyle) || "tight");
const hcStyleLabel = hcStyle === "loose" ? "Crochet Style: Loose Crochet (Flexible / Max Storage - Same Yarn)" : "Crochet Style: Tight Crochet (Rigid & Structured Body)";
re.push(\`Yarn Tier: \${j}\`);
re.push(hcStyleLabel);
let oe=re.join(" | ");`;

replaceUnique(haRePushTarget, haRePushReplacement, "ha order notes crochetStyle insertion");

// In waitlistOrder creation:
const waitlistOrderTarget = `const waitlistOrder = c({\n    recipeId: As.id,`;
const waitlistOrderReplacement = `const waitlistOrder = c({\n    crochetStyle: hcStyle,\n    crochetStyleLabel: hcStyleLabel,\n    recipeId: As.id,`;

replaceUnique(waitlistOrderTarget, waitlistOrderReplacement, "waitlistOrder crochetStyle attribute");

// In placed order creation:
const placedOrderTarget = `const rs = c({\n  recipeId: As.id,`;
const placedOrderReplacement = `const rs = c({\n  crochetStyle: hcStyle,\n  crochetStyleLabel: hcStyleLabel,\n  recipeId: As.id,`;

replaceUnique(placedOrderTarget, placedOrderReplacement, "placed order crochetStyle attribute");

// In Sn waitlist:
const snWaitlistTarget = `Sn({\n    orderId: waitlistOrder.id,`;
const snWaitlistReplacement = `Sn({\n    crochetStyle: hcStyle,\n    crochetStyleLabel: hcStyleLabel,\n    orderId: waitlistOrder.id,`;

replaceUnique(snWaitlistTarget, snWaitlistReplacement, "Sn waitlist crochetStyle");

// In Sn placed:
const snPlacedTarget = `Sn({\n    orderId: rs.id,`;
const snPlacedReplacement = `Sn({\n    crochetStyle: hcStyle,\n    crochetStyleLabel: hcStyleLabel,\n    orderId: rs.id,`;

replaceUnique(snPlacedTarget, snPlacedReplacement, "Sn placed crochetStyle");

// ----------------------------------------------------------------------
// 6. CustomerOrderPortal (J9): Confirmation Screen St details
// ----------------------------------------------------------------------
const confirmationModelRowTarget = `t.jsxDEV("span",{className:"text-stone-500 font-medium",children:"Model"},void 0,!1,{fileName:"/app/applet/src/components/CustomerOrderPortal.tsx",lineNumber:1259,columnNumber:17},this),t.jsxDEV("span",{className:"font-semibold text-stone-900",children:St.recipeName},void 0,!1,{fileName:"/app/applet/src/components/CustomerOrderPortal.tsx",lineNumber:1260,columnNumber:17},this)]},void 0,!0,{fileName:"/app/applet/src/components/CustomerOrderPortal.tsx",lineNumber:1258,columnNumber:14},this),`;

const confirmationModelRowReplacement = confirmationModelRowTarget + `(St.crochetStyle||(St.crochetStyleLabel&&St.crochetStyleLabel.includes("Crochet Style:")))&&t.jsxDEV("div",{className:"flex justify-between items-center text-sm py-1.5 border-b border-stone-100 col-span-2",children:[
  t.jsxDEV("span",{className:"text-stone-500 font-medium",children:"Crochet Style"},void 0,!1),
  t.jsxDEV("div",{className:"text-right",children:[
    t.jsxDEV("span",{className:"font-bold text-xs block " + ((St.crochetStyle==="loose"||(St.crochetStyleLabel&&St.crochetStyleLabel.includes("Loose")))?"text-amber-800":"text-stone-900"),children:(St.crochetStyle==="loose"||(St.crochetStyleLabel&&St.crochetStyleLabel.includes("Loose")))?"✨ Loose Crochet":"📐 Tight Crochet"},void 0,!1),
    t.jsxDEV("span",{className:"text-[10px] text-stone-500 block",children:(St.crochetStyle==="loose"||(St.crochetStyleLabel&&St.crochetStyleLabel.includes("Loose")))?"Flexible with more storage (same yarn)":"Rigid shaped body with tighter stitch"},void 0,!1)
  ]},void 0,!0)
]},void 0,!0),`;

replaceUnique(confirmationModelRowTarget, confirmationModelRowReplacement, "Confirmation screen St crochetStyle row");

// ----------------------------------------------------------------------
// 7. CustomerOrderTracker (WP): Display Crochet Style
// ----------------------------------------------------------------------
const trackerColorwayTarget = `Y.yarnColorName&&t.jsxDEV("div",{className:"flex justify-between text-sm py-1.5 border-b border-stone-200/60",children:[t.jsxDEV("span",{className:"text-stone-500",children:"Colorway / Yarn"}`;

const trackerColorwayReplacement = `(Y.crochetStyle||(Y.notes&&Y.notes.toLowerCase().includes("crochet style:")))&&t.jsxDEV("div",{className:"flex justify-between text-sm py-1.5 border-b border-stone-200/60",children:[
  t.jsxDEV("span",{className:"text-stone-500",children:"Crochet Style"},void 0,!1),
  t.jsxDEV("span",{className:"font-bold " + ((Y.crochetStyle==="loose"||(Y.notes&&Y.notes.toLowerCase().includes("loose crochet")))?"text-amber-800":"text-stone-900"),children:(Y.crochetStyle==="loose"||(Y.notes&&Y.notes.toLowerCase().includes("loose crochet")))?"✨ Loose Crochet (Flexible & Max Storage)":"📐 Tight Crochet (Rigid & Structured Body)"},void 0,!1)
]},void 0,!0),` + trackerColorwayTarget;

replaceUnique(trackerColorwayTarget, trackerColorwayReplacement, "Order Tracker WP Crochet Style row");

// ----------------------------------------------------------------------
// 8. Orders.tsx (Bse): Display Crochet Style badge on Order Cards
// ----------------------------------------------------------------------
const ordersTagsTarget = `j.deliveryMethod==="shipping"&&t.jsxDEV("span",{className:"inline-flex items-center gap-0.5 text-[10px] font-bold text-sky-700 bg-sky-50 px-1.5 py-0.5 rounded border border-sky-200"`;

const ordersTagsReplacement = `(j.crochetStyle==="loose"||(j.notes&&j.notes.toLowerCase().includes("loose crochet")))?t.jsxDEV("span",{className:"inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-300",title:"Flexible bag with more storage (same yarn)",children:"✨ Loose Crochet"}):t.jsxDEV("span",{className:"inline-flex items-center gap-0.5 text-[10px] font-bold text-stone-700 bg-stone-100 px-1.5 py-0.5 rounded border border-stone-300",title:"Rigid shaped body with tighter stitch",children:"📐 Tight Crochet"}),` + ordersTagsTarget;

replaceUnique(ordersTagsTarget, ordersTagsReplacement, "Orders.tsx crochetStyle badge on order cards");

// ----------------------------------------------------------------------
// 9. ProjectYieldCalculator (mse): Add Artisan Stitch Yield Callout
// ----------------------------------------------------------------------
const mseCalculatorTarget = `t.jsxDEV(Us,{size:20,className:"text-amber-700 animate-pulse"},void 0,!1,{fileName:"/app/applet/src/components/materials/ProjectYieldCalculator.tsx",lineNumber:130,columnNumber:15},this)}`;

const mseCalculatorReplacement = mseCalculatorTarget + `,t.jsxDEV("div",{className:"mt-2 p-2.5 bg-amber-50/90 border border-amber-200 rounded-xl text-xs text-amber-900",children:[
  t.jsxDEV("span",{className:"font-bold block mb-0.5",children:"💡 Artisan Stitch Yield Note:"}),
  "Both Tight Crochet (rigid & structured body) and Loose Crochet (flexible bag with more storage) consume the exact same amount of yarn per piece."
]},void 0,!0)`;

replaceUnique(mseCalculatorTarget, mseCalculatorReplacement, "ProjectYieldCalculator artisan stitch yield note");

// Write modified bundle
fs.writeFileSync(bundlePath, code, 'utf8');
console.log("Successfully wrote updated bundle! New length:", code.length);
