const fs = require("fs");
const path = require("path");

const bundlePath = path.join(__dirname, "../assets/index-DvHwwmCa.js");
let bundle = fs.readFileSync(bundlePath, "utf8");

// 1. Inject state hooks into `function use()`
const stateHookTarget = `[qe,ts]=C.useState(0);C.useEffect(`;
const stateHookReplacement = `[qe,ts]=C.useState(0),[selectedTags,setSelectedTags]=C.useState(new Set()),[isPrintTagsOpen,setIsPrintTagsOpen]=C.useState(!1);C.useEffect(`;
if (bundle.includes(stateHookTarget)) {
    bundle = bundle.replace(stateHookTarget, stateHookReplacement);
    console.log("Injected state hooks.");
} else {
    console.error("Could not find stateHookTarget.");
}

// 2. Inject checkboxes into ready-made item cards
const checkboxTarget = `de.imageUrl?t.jsxDEV("img",{src:de.imageUrl||void 0`;
const checkboxReplacement = `t.jsxDEV("input",{type:"checkbox",checked:selectedTags.has(H.id),onChange:(ev)=>{const next=new Set(selectedTags);if(ev.target.checked){next.add(H.id);}else{next.delete(H.id);}setSelectedTags(next);},className:"absolute top-3 left-3 z-30 w-5 h-5 rounded border-stone-300 text-amber-600 focus:ring-amber-500 cursor-pointer shadow-sm",onClick:(ev)=>ev.stopPropagation()},void 0,!1,{fileName:"custom",lineNumber:1,columnNumber:1},this),de.imageUrl?t.jsxDEV("img",{src:de.imageUrl||void 0`;
if (bundle.includes(checkboxTarget)) {
    bundle = bundle.replace(checkboxTarget, checkboxReplacement);
    console.log("Injected checkboxes.");
} else {
    console.error("Could not find checkboxTarget.");
}

// 3. Inject Bulk Bar and MarketTagsModal at the end of `use()`
const endOfUseTarget = `lineNumber:389,columnNumber:5},this)}`;
const bulkBarAndModal = `
    selectedTags.size > 0 && t.jsxDEV("div",{className:"fixed bottom-6 left-1/2 -translate-x-1/2 z-40 w-11/12 max-w-xl bg-stone-900 text-white rounded-2xl p-3 shadow-2xl border border-stone-700 flex items-center justify-between gap-3 animate-slideUp",children:[
        t.jsxDEV("div",{className:"flex items-center gap-3",children:[
            t.jsxDEV("div",{className:"flex items-center gap-2 bg-stone-800 px-3 py-1.5 rounded-xl border border-stone-700",children:[
                t.jsxDEV("span",{className:"font-bold text-xs sm:text-sm text-white",children:[selectedTags.size," selected"]})
            ]}),
            t.jsxDEV("button",{type:"button",onClick:()=>setSelectedTags(new Set()),className:"text-xs text-stone-400 hover:text-white cursor-pointer",children:"Clear"})
        ]}),
        t.jsxDEV("div",{className:"flex items-center gap-2",children:[
            t.jsxDEV("button",{type:"button",onClick:()=>{
                const next = new Set(selectedTags);
                Yt.forEach(item => next.add(item.id));
                setSelectedTags(next);
            },className:"px-3 py-1.5 text-xs font-semibold text-white bg-stone-700 hover:bg-stone-600 rounded-xl cursor-pointer",children:"Select All"}),
            t.jsxDEV("button",{type:"button",onClick:()=>setIsPrintTagsOpen(!0),className:"px-3 py-1.5 text-xs font-bold text-stone-900 bg-white hover:bg-stone-100 rounded-xl cursor-pointer",children:"Print QR Tags"})
        ]})
    ]}),
    isPrintTagsOpen && t.jsxDEV(MarketTagsModal, { materials: n, selectedIds: selectedTags, isOpen: isPrintTagsOpen, onClose: ()=>setIsPrintTagsOpen(!1) })
`;
const endOfUseReplacement = `,${bulkBarAndModal}]` + endOfUseTarget.substring(1);
if (bundle.includes(endOfUseTarget)) {
    bundle = bundle.replace(endOfUseTarget, endOfUseReplacement);
    console.log("Injected bulk bar and modal at end of use().");
} else {
    console.error("Could not find endOfUseTarget.");
}

// 4. Inject MarketTagsModal definition right before `function QP(`
// We need to implement MarketTagsModal
const marketTagsModalCode = `
function MarketTagsModal({ materials, selectedIds, isOpen, onClose }) {
  const [useSmallTags, setUseSmallTags] = C.useState(false);
  const selectedItems = materials.filter(m => selectedIds.has(m.id));
  
  if (!isOpen) return null;
  
  return t.jsxDEV("div", {
    className: "fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-stone-900/70 backdrop-blur-xs animate-fadeIn",
    children: t.jsxDEV("div", {
      className: "bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-stone-200 overflow-hidden",
      onClick: e => e.stopPropagation(),
      children: [
        t.jsxDEV("div", {
          className: "px-6 py-4 border-b border-stone-200 flex items-center justify-between bg-stone-50/90 print:hidden",
          children: [
            t.jsxDEV("div", {
              className: "flex items-center gap-3",
              children: [
                t.jsxDEV("h2", {
                  className: "text-lg font-serif font-bold text-stone-900",
                  children: "Print Market Price Tags"
                }),
                t.jsxDEV("span", {
                  className: "bg-stone-100 text-stone-800 text-[11px] font-bold px-2 py-0.5 rounded-full border border-stone-200",
                  children: [selectedItems.length, " Tags Ready"]
                })
              ]
            }),
            t.jsxDEV("div", {
              className: "flex items-center gap-2",
              children: [
                t.jsxDEV("label", {
                  className: "flex items-center gap-2 text-xs font-semibold text-stone-600 cursor-pointer mr-4",
                  children: [
                    t.jsxDEV("input", {
                      type: "checkbox",
                      checked: useSmallTags,
                      onChange: (e) => setUseSmallTags(e.target.checked),
                      className: "rounded border-stone-300 text-stone-900 focus:ring-stone-900 cursor-pointer"
                    }),
                    "Small Tags (For Hardware/Straps)"
                  ]
                }),
                t.jsxDEV("button", {
                  type: "button",
                  onClick: onClose,
                  className: "px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 rounded-xl transition-colors cursor-pointer",
                  children: "Cancel"
                }),
                t.jsxDEV("button", {
                  type: "button",
                  onClick: () => window.print(),
                  className: "px-4 py-2 text-xs font-bold text-white bg-stone-900 hover:bg-stone-800 rounded-xl shadow-sm transition-colors cursor-pointer flex items-center gap-2",
                  children: "Print QR Tags"
                })
              ]
            })
          ]
        }),
        t.jsxDEV("div", {
          className: "p-8 overflow-y-auto bg-stone-200/50 flex-1 print:p-0 print:bg-white print:overflow-visible",
          children: t.jsxDEV("div", {
            className: \`grid gap-6 mx-auto bg-white p-8 shadow-sm print:shadow-none print:p-0 \${useSmallTags ? "grid-cols-4 sm:grid-cols-5 md:grid-cols-6 print:grid-cols-6 max-w-5xl" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 print:grid-cols-4 max-w-4xl"}\`,
            children: selectedItems.map(item => {
              const url = window.location.origin + "/product/" + item.id;
              const qrUrl = "https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=" + encodeURIComponent(url);
              return t.jsxDEV("div", {
                className: \`flex flex-col items-center justify-between text-center border-2 border-dashed border-stone-300 print:border-solid print:border-stone-200 break-inside-avoid \${useSmallTags ? "p-3 h-[180px] rounded-lg" : "p-4 h-[260px] rounded-2xl"}\`,
                children: [
                  t.jsxDEV("div", {
                    className: "flex flex-col items-center gap-1 w-full",
                    children: [
                      t.jsxDEV("span", {
                        className: \`font-serif font-bold text-stone-900 line-clamp-2 leading-tight \${useSmallTags ? "text-[11px]" : "text-sm"}\`,
                        children: item.name || "Untitled"
                      }),
                      t.jsxDEV("span", {
                        className: \`text-stone-500 line-clamp-1 \${useSmallTags ? "text-[9px]" : "text-[11px]"}\`,
                        children: item.brand || "Hook & Chain"
                      })
                    ]
                  }),
                  t.jsxDEV("img", {
                    src: qrUrl,
                    alt: "QR Code",
                    className: \`object-contain \${useSmallTags ? "w-16 h-16 my-2" : "w-24 h-24 my-3"}\`
                  }),
                  t.jsxDEV("div", {
                    className: \`font-bold text-stone-900 \${useSmallTags ? "text-sm" : "text-lg"}\`,
                    children: "$" + Number(item.unitCost || 0).toFixed(2)
                  })
                ]
              }, item.id);
            })
          })
        })
      ]
    })
  });
}
`;

const qpTarget = `function QP(`;
if (bundle.includes(qpTarget)) {
    bundle = bundle.replace(qpTarget, marketTagsModalCode + "\n" + qpTarget);
    console.log("Injected MarketTagsModal.");
} else {
    console.error("Could not find QP function to inject MarketTagsModal.");
}

fs.writeFileSync(bundlePath, bundle);
console.log("Done patching bundle.");
