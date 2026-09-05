const fs = require("fs");
const path = require("path");

const modernKpPath = path.join(__dirname, "modern_kp.js");
let modernKp = fs.readFileSync(modernKpPath, "utf8");

// 1. Fix receipt deposit & payment JSX in modern_kp.js
// Replace the array of divs with keys in props with Fragment with static children (no key props)
const receiptTarget = `                  lastCompletedSale.isDeposit ? [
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
                  ],`;

const receiptReplacement = `                  lastCompletedSale.isDeposit ? t.jsxDEV(t.Fragment,{children:[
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
                  ]}),`;

if (!modernKp.includes(receiptTarget)) {
  console.error("receiptTarget not found in modern_kp.js!");
  process.exit(1);
}
modernKp = modernKp.replace(receiptTarget, receiptReplacement);
console.log("1. Fixed receipt deposit/balance JSX in modern_kp.js");

// 2. Fix quickAddItems empty state array [ t.jsxDEV(...) ] -> t.jsxDEV(...)
const emptyGridTarget = `quickAddItems.filter(it => quickAddFilter === "all" || it.category === quickAddFilter).length === 0 ? [
              t.jsxDEV("div",{className:"col-span-full py-6 text-center text-stone-500 bg-stone-50/50 rounded-2xl border border-dashed border-stone-200",children:[
                t.jsxDEV("p",{className:"text-xs font-medium mb-2",children:"No slots matching this category filter."}),
                t.jsxDEV("button",{
                  type:"button",
                  onClick:()=>{setEditingSlot(null);setIsQuickAddEditModalOpen(true);},
                  className:"px-3 py-1.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold cursor-pointer shadow-xs",
                  children:"+ Add / Restore Slots"
                })
              ]})
            ] : quickAddItems`;

const emptyGridReplacement = `quickAddItems.filter(it => quickAddFilter === "all" || it.category === quickAddFilter).length === 0 ? t.jsxDEV("div",{className:"col-span-full py-6 text-center text-stone-500 bg-stone-50/50 rounded-2xl border border-dashed border-stone-200",children:[
                t.jsxDEV("p",{className:"text-xs font-medium mb-2",children:"No slots matching this category filter."}),
                t.jsxDEV("button",{
                  type:"button",
                  onClick:()=>{setEditingSlot(null);setIsQuickAddEditModalOpen(true);},
                  className:"px-3 py-1.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold cursor-pointer shadow-xs",
                  children:"+ Add / Restore Slots"
                })
              ]}) : quickAddItems`;

if (!modernKp.includes(emptyGridTarget)) {
  console.error("emptyGridTarget not found in modern_kp.js!");
  process.exit(1);
}
modernKp = modernKp.replace(emptyGridTarget, emptyGridReplacement);
console.log("2. Fixed empty slots array brackets in modern_kp.js");

// 3. Fix emoji picker key inside props -> 3rd argument em
const emojiTarget = `["🧶","👜","🪡","🔖","⛓️","✨","🌸","🧼"].map(em =>
                          t.jsxDEV("button",{
                            key:em,
                            type:"button",
                            onClick:()=>setEditingForm(prev=>({...prev, iconEmoji: em})),
                            className:"w-7 h-7 flex items-center justify-center rounded-lg bg-white border border-stone-200 hover:bg-stone-100 text-sm cursor-pointer",
                            children:em
                          })
                        )`;

const emojiReplacement = `["🧶","👜","🪡","🔖","⛓️","✨","🌸","🧼"].map(em =>
                          t.jsxDEV("button",{
                            type:"button",
                            onClick:()=>setEditingForm(prev=>({...prev, iconEmoji: em})),
                            className:"w-7 h-7 flex items-center justify-center rounded-lg bg-white border border-stone-200 hover:bg-stone-100 text-sm cursor-pointer",
                            children:em
                          }, em)
                        )`;

if (!modernKp.includes(emojiTarget)) {
  console.error("emojiTarget not found in modern_kp.js!");
  process.exit(1);
}
modernKp = modernKp.replace(emojiTarget, emojiReplacement);
console.log("3. Fixed emoji buttons key prop in modern_kp.js");

// 4. Fix quickAddItems edit modal list: key: item.id in props -> 3rd argument item.id
const quickAddListTarget = `                  children:quickAddItems.map(item => {
                    const isComm = item.category === "commission";
                    return t.jsxDEV("div",{
                      key:item.id,
                      className:"p-3 rounded-2xl border border-stone-200 hover:border-amber-300 bg-white flex items-center justify-between gap-3 transition-colors shadow-2xs",`;

const quickAddListEndTarget = `                            title:"Remove this slot (if you do not offer it)",
                            children:[
                              t.jsxDEV(on,{size:12}),
                              t.jsxDEV("span",{className:"hidden sm:inline",children:"Remove"})
                            ]
                          })
                        ]})
                      ]
                    });
                  })`;

if (!modernKp.includes(quickAddListTarget) || !modernKp.includes(quickAddListEndTarget)) {
  console.error("quickAddListTarget or end not found in modern_kp.js!");
  process.exit(1);
}

const quickAddListReplacement = `                  children:quickAddItems.map(item => {
                    const isComm = item.category === "commission";
                    return t.jsxDEV("div",{
                      className:"p-3 rounded-2xl border border-stone-200 hover:border-amber-300 bg-white flex items-center justify-between gap-3 transition-colors shadow-2xs",`;

const quickAddListEndReplacement = `                            title:"Remove this slot (if you do not offer it)",
                            children:[
                              t.jsxDEV(on,{size:12}),
                              t.jsxDEV("span",{className:"hidden sm:inline",children:"Remove"})
                            ]
                          })
                        ]})
                      ]
                    }, item.id);
                  })`;

modernKp = modernKp.replace(quickAddListTarget, quickAddListReplacement);
modernKp = modernKp.replace(quickAddListEndTarget, quickAddListEndReplacement);
console.log("4. Fixed quickAddItems modal list key prop in modern_kp.js");

// Save modern_kp.js
fs.writeFileSync(modernKpPath, modernKp, "utf8");
console.log("Updated scripts/modern_kp.js successfully!");

// Now inject updated modern_kp.js into assets/index-DvHwwmCa.js using inject_final_pos logic
const bundlePath = path.join(__dirname, "../assets/index-DvHwwmCa.js");
let bundle = fs.readFileSync(bundlePath, "utf8");
const camCode = fs.readFileSync(path.join(__dirname, "camera_scanner.js"), "utf8");

const camIdx = bundle.indexOf("function CameraQRScannerModal(");
if (camIdx === -1) {
  console.error("CameraQRScannerModal not found in bundle!");
  process.exit(1);
}
const tseIdx = bundle.indexOf("function Tse(");
if (tseIdx === -1) {
  console.error("function Tse( not found in bundle!");
  process.exit(1);
}

console.log(`Injecting into bundle from ${camIdx} to ${tseIdx}...`);
bundle = bundle.substring(0, camIdx) + camCode + "\n" + modernKp + "\n" + bundle.substring(tseIdx);

// 5. Fix App.tsx active tab container in bundle
// t.jsxDEV("div",{key:n,className:"flex-1 admin-page-transition",...},void 0,!0,{fileName:"/app/applet/src/App.tsx",lineNumber:250,columnNumber:9},this)
const appDivStart = `t.jsxDEV("div",{key:n,className:"flex-1 admin-page-transition",children:[`;
const appDivEnd = `)]},void 0,!0,{fileName:"/app/applet/src/App.tsx",lineNumber:250,columnNumber:9},this)`;

if (bundle.includes(appDivStart) && bundle.includes(appDivEnd)) {
  bundle = bundle.replace(appDivStart, `t.jsxDEV("div",{className:"flex-1 admin-page-transition",children:[`);
  bundle = bundle.replace(appDivEnd, `)]},n,!0,{fileName:"/app/applet/src/App.tsx",lineNumber:250,columnNumber:9},this)`);
  console.log("5. Fixed App.tsx active tab container key in bundle");
} else {
  console.warn("Could not find App.tsx active tab container pattern in bundle; checking...");
}

fs.writeFileSync(bundlePath, bundle, "utf8");
console.log("Wrote updated assets/index-DvHwwmCa.js successfully!");
