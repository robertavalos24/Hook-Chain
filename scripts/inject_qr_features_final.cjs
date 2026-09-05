const fs = require('fs');

let bundle = fs.readFileSync('./assets/index-DvHwwmCa.js', 'utf8');

console.log("Injecting QrSvgIcon, BagQRCodeModal, and DigitalCareGuidePage...");

// 1. Definition of QrSvgIcon, BagQRCodeModal, and DigitalCareGuidePage
const componentsCode = `
function QrSvgIcon({size = 14, className = ""}) {
  return t.jsxDEV("svg", {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "2",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    className: className,
    children: [
      t.jsxDEV("rect", { width: "6", height: "6", x: "3", y: "3", rx: "1" }, void 0, !1, {}, this),
      t.jsxDEV("rect", { width: "6", height: "6", x: "15", y: "3", rx: "1" }, void 0, !1, {}, this),
      t.jsxDEV("rect", { width: "6", height: "6", x: "3", y: "15", rx: "1" }, void 0, !1, {}, this),
      t.jsxDEV("path", { d: "M21 15h-3a2 2 0 0 0-2 2v4" }, void 0, !1, {}, this),
      t.jsxDEV("path", { d: "M21 21v.01" }, void 0, !1, {}, this),
      t.jsxDEV("path", { d: "M12 7v3a2 2 0 0 1-2 2H7" }, void 0, !1, {}, this),
      t.jsxDEV("path", { d: "M3 12h.01" }, void 0, !1, {}, this),
      t.jsxDEV("path", { d: "M12 3h.01" }, void 0, !1, {}, this),
      t.jsxDEV("path", { d: "M12 16v.01" }, void 0, !1, {}, this),
      t.jsxDEV("path", { d: "M16 12h1" }, void 0, !1, {}, this),
      t.jsxDEV("path", { d: "M21 12v.01" }, void 0, !1, {}, this),
      t.jsxDEV("path", { d: "M12 21v-1" }, void 0, !1, {}, this)
    ]
  }, void 0, !0, {}, this);
}

function BagQRCodeModal({bag, onClose}) {
  if (!bag) return null;
  const [copied, setCopied] = C.useState(false);
  const [qrUrl, setQrUrl] = C.useState(null);
  const [loading, setLoading] = C.useState(true);
  const [tagType, setTagType] = C.useState("care");

  const bagName = bag.name || "Handcrafted Crochet Bag";
  const bagColor = bag.colorway || bag.yarnColorName || "Artisan Craft";
  const bagPrice = bag.price || 65;

  const targetLink = C.useMemo(() => {
    if (typeof window === "undefined") return "";
    const origin = window.location.origin;
    if (tagType === "care") {
      return origin + "/?mode=care&bagId=" + encodeURIComponent(bag.id || "") + "&name=" + encodeURIComponent(bagName) + "&color=" + encodeURIComponent(bagColor);
    }
    return origin + "/?mode=shop&selectedBag=" + encodeURIComponent(bag.id || "") + "&name=" + encodeURIComponent(bagName);
  }, [bag, tagType, bagName, bagColor]);

  C.useEffect(() => {
    if (!targetLink) return;
    setLoading(true);
    fetch("/api/qr-code?url=" + encodeURIComponent(targetLink) + "&size=360")
      .then(r => r.json())
      .then(d => {
        if (d.qrDataUrl) {
          setQrUrl(d.qrDataUrl);
        }
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
      });
  }, [targetLink]);

  const handleCopy = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(targetLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handlePrint = () => {
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(
      "<!DOCTYPE html><html><head><title>" + bagName + " - Care Tag</title>" +
      "<style>" +
      "@page { size: 3.5in 5in; margin: 0; }" +
      "body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 24px; text-align: center; color: #1c1917; background: #fafaf9; }" +
      ".tag { border: 2px dashed #d6d3d1; padding: 20px; border-radius: 18px; background: #fff; max-width: 280px; margin: 0 auto; box-shadow: 0 4px 14px rgba(0,0,0,0.06); }" +
      ".brand { font-size: 11px; font-weight: 800; letter-spacing: 0.18em; text-transform: uppercase; color: #78716c; margin-bottom: 6px; }" +
      ".title { font-size: 18px; font-weight: 800; margin: 0 0 4px 0; color: #1c1917; }" +
      ".meta { font-size: 12px; color: #78716c; margin-bottom: 12px; }" +
      ".qr { width: 170px; height: 170px; margin: 0 auto 10px; border-radius: 10px; border: 1px solid #e7e5e4; }" +
      ".prompt { font-size: 11px; font-weight: 700; color: #b45309; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 10px; }" +
      ".instructions { font-size: 10.5px; line-height: 1.45; color: #44403c; text-align: left; background: #f5f5f4; padding: 10px 12px; border-radius: 10px; }" +
      ".instructions p { margin: 3px 0; }" +
      ".footer { font-size: 9.5px; color: #a8a29e; margin-top: 12px; font-weight: 600; }" +
      "</style></head><body>" +
      "<div class='tag'>" +
      "<div class='brand'>Hook & Chain</div>" +
      "<h2 class='title'>" + bagName + "</h2>" +
      "<div class='meta'>" + bagColor + " • Handcrafted</div>" +
      (qrUrl ? "<img class='qr' src='" + qrUrl + "' alt='QR' />" : "") +
      "<div class='prompt'>Scan for Digital Care Guide</div>" +
      "<div class='instructions'>" +
      "<p>✨ <strong>Wash:</strong> Gentle hand-wash cold with mild detergent</p>" +
      "<p>🌬️ <strong>Dry:</strong> Gently press water out & dry flat on towel</p>" +
      "<p>🚫 <strong>Care:</strong> Do not machine dry, hang, or bleach</p>" +
      "</div>" +
      "<div class='footer'>Made with love • Thank you for supporting artisan craft!</div>" +
      "</div>" +
      "<script>window.onload = function() { window.print(); };<\\/script></body></html>"
    );
    w.document.close();
  };

  return t.jsxDEV("div", {
    className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs animate-fadeIn",
    onClick: (e) => { if (e.target === e.currentTarget) onClose(); },
    children: t.jsxDEV("div", {
      className: "bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-stone-200 overflow-hidden relative flex flex-col max-h-[92vh] overflow-y-auto",
      children: [
        t.jsxDEV("div", {
          className: "flex items-start justify-between gap-3 mb-4",
          children: [
            t.jsxDEV("div", {
              children: [
                t.jsxDEV("span", {
                  className: "text-[10px] uppercase tracking-wider font-extrabold text-amber-800 bg-amber-100/80 border border-amber-300 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1",
                  children: [t.jsxDEV(QrSvgIcon, { size: 11 }), "Digital Bag Care Tag"]
                }, void 0, !0, {}, this),
                t.jsxDEV("h3", {
                  className: "text-lg font-serif font-bold text-stone-900 mt-1.5",
                  children: bagName
                }, void 0, !1, {}, this),
                t.jsxDEV("p", {
                  className: "text-xs text-stone-500",
                  children: [bagColor, " • $", bagPrice]
                }, void 0, !0, {}, this)
              ]
            }, void 0, !0, {}, this),
            t.jsxDEV("button", {
              type: "button",
              onClick: onClose,
              className: "w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-600 flex items-center justify-center text-sm cursor-pointer transition-colors",
              children: "✕"
            }, void 0, !1, {}, this)
          ]
        }, void 0, !0, {}, this),
        t.jsxDEV("div", {
          className: "flex items-center bg-stone-100 p-1 rounded-xl mb-4 text-xs font-semibold",
          children: [
            t.jsxDEV("button", {
              type: "button",
              onClick: () => setTagType("care"),
              className: "flex-1 py-1.5 rounded-lg transition-all cursor-pointer " + (tagType === "care" ? "bg-white text-stone-900 shadow-xs font-bold" : "text-stone-500 hover:text-stone-800"),
              children: "Digital Care Guide"
            }, void 0, !1, {}, this),
            t.jsxDEV("button", {
              type: "button",
              onClick: () => setTagType("order"),
              className: "flex-1 py-1.5 rounded-lg transition-all cursor-pointer " + (tagType === "order" ? "bg-white text-stone-900 shadow-xs font-bold" : "text-stone-500 hover:text-stone-800"),
              children: "Customer Order Link"
            }, void 0, !1, {}, this)
          ]
        }, void 0, !0, {}, this),
        t.jsxDEV("div", {
          className: "flex flex-col items-center justify-center bg-stone-50 p-5 rounded-2xl border border-stone-200/80 mb-4",
          children: [
            loading ? t.jsxDEV("div", {
              className: "w-44 h-44 flex flex-col items-center justify-center text-stone-400 gap-2",
              children: [
                t.jsxDEV("div", { className: "w-8 h-8 border-2 border-amber-600 border-t-transparent rounded-full animate-spin" }, void 0, !1, {}, this),
                t.jsxDEV("span", { className: "text-xs font-medium", children: "Generating QR code..." }, void 0, !1, {}, this)
              ]
            }, void 0, !0, {}, this) : qrUrl ? t.jsxDEV("img", {
              src: qrUrl,
              alt: "Bag QR Code",
              className: "w-44 h-44 rounded-xl shadow-xs bg-white p-2 border border-stone-200"
            }, void 0, !1, {}, this) : t.jsxDEV("div", {
              className: "w-44 h-44 flex items-center justify-center text-stone-400 text-xs",
              children: "Could not generate QR"
            }, void 0, !1, {}, this),
            t.jsxDEV("span", {
              className: "text-[11px] font-bold text-stone-700 mt-2.5 text-center",
              children: tagType === "care" ? "Scannable tag linking to item's digital care guide" : "Scannable tag linking to shop & custom commission page"
            }, void 0, !1, {}, this),
            t.jsxDEV("span", {
              className: "text-[10px] text-stone-400 font-mono mt-0.5 max-w-[280px] truncate text-center",
              children: targetLink
            }, void 0, !1, {}, this)
          ]
        }, void 0, !0, {}, this),
        t.jsxDEV("div", {
          className: "bg-amber-50/70 border border-amber-200/80 rounded-2xl p-3.5 mb-4 text-xs text-stone-800 space-y-1.5",
          children: [
            t.jsxDEV("div", { className: "font-bold text-stone-900 flex items-center gap-1.5", children: ["✨ Care Guide Quick Summary:"] }, void 0, !0, {}, this),
            t.jsxDEV("div", { className: "text-[11px] text-stone-600 space-y-1", children: [
              t.jsxDEV("p", { children: "• Hand-wash only in cold water with gentle detergent" }, void 0, !1, {}, this),
              t.jsxDEV("p", { children: "• Never wring; press water out flat using a clean towel" }, void 0, !1, {}, this),
              t.jsxDEV("p", { children: "• Reshape while damp and air dry flat in shade" }, void 0, !1, {}, this),
              t.jsxDEV("p", { children: "• Store lightly stuffed to maintain stitch structure & silhouette" }, void 0, !1, {}, this)
            ]}, void 0, !0, {}, this)
          ]
        }, void 0, !0, {}, this),
        t.jsxDEV("div", {
          className: "grid grid-cols-2 gap-2.5",
          children: [
            t.jsxDEV("button", {
              type: "button",
              onClick: handleCopy,
              className: "py-2.5 px-3 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-xs border border-stone-300 transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs",
              children: [
                t.jsxDEV("span", { children: copied ? "✓ Copied!" : "📋 Copy Link" }, void 0, !1, {}, this)
              ]
            }, void 0, !0, {}, this),
            t.jsxDEV("button", {
              type: "button",
              onClick: handlePrint,
              className: "py-2.5 px-3 rounded-xl bg-amber-700 hover:bg-amber-800 text-white font-bold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-xs",
              children: [
                t.jsxDEV(QrSvgIcon, { size: 14 }),
                t.jsxDEV("span", { children: "Print Bag Tag" }, void 0, !1, {}, this)
              ]
            }, void 0, !0, {}, this)
          ]
        }, void 0, !0, {}, this)
      ]
    }, void 0, !0, {}, this)
  }, void 0, !1, {}, this);
}

function DigitalCareGuidePage({info, onExit}) {
  const bagName = (info && info.name) || "Handcrafted Crochet Bag";
  const bagColor = (info && info.colorway) || "Artisan Hand-Crocheted";

  return t.jsxDEV("div", {
    className: "min-h-screen bg-stone-50 text-stone-900 flex flex-col items-center justify-start p-4 sm:p-6",
    children: [
      t.jsxDEV("header", {
        className: "w-full max-w-xl flex items-center justify-between py-4 border-b border-stone-200 mb-6",
        children: [
          t.jsxDEV("div", {
            className: "flex items-center gap-2",
            children: [
              t.jsxDEV("div", { className: "w-8 h-8 rounded-full bg-stone-900 text-white font-serif font-bold flex items-center justify-center text-sm", children: "H" }, void 0, !1, {}, this),
              t.jsxDEV("span", { className: "font-serif font-bold text-lg tracking-tight", children: "Hook & Chain" }, void 0, !1, {}, this)
            ]
          }, void 0, !0, {}, this),
          t.jsxDEV("button", {
            type: "button",
            onClick: onExit,
            className: "text-xs font-bold px-3 py-1.5 rounded-xl bg-white border border-stone-300 hover:bg-stone-100 text-stone-700 cursor-pointer shadow-2xs transition-colors",
            children: "Browse Shop →"
          }, void 0, !1, {}, this)
        ]
      }, void 0, !0, {}, this),
      t.jsxDEV("main", {
        className: "w-full max-w-xl bg-white rounded-3xl p-6 sm:p-8 border border-stone-200 shadow-lg space-y-6",
        children: [
          t.jsxDEV("div", {
            className: "text-center space-y-2 border-b border-stone-100 pb-6",
            children: [
              t.jsxDEV("span", {
                className: "text-[11px] uppercase tracking-widest font-extrabold text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1 rounded-full inline-block",
                children: "Official Digital Care Guide"
              }, void 0, !1, {}, this),
              t.jsxDEV("h1", {
                className: "text-2xl sm:text-3xl font-serif font-bold text-stone-900 mt-2",
                children: bagName
              }, void 0, !1, {}, this),
              t.jsxDEV("p", {
                className: "text-stone-500 text-sm",
                children: [bagColor, " • 100% Handcrafted Artisan Crochet"]
              }, void 0, !0, {}, this)
            ]
          }, void 0, !0, {}, this),
          t.jsxDEV("div", {
            className: "space-y-4",
            children: [
              t.jsxDEV("h2", { className: "text-sm font-bold text-stone-900 uppercase tracking-wider flex items-center gap-2", children: ["🧼 Washing & Cleansing"] }, void 0, !0, {}, this),
              t.jsxDEV("div", {
                className: "bg-stone-50 rounded-2xl p-4 border border-stone-200 space-y-2.5 text-xs text-stone-700",
                children: [
                  t.jsxDEV("p", { children: ["💧 ", t.jsxDEV("strong", { children: "Cold Water Only:" }, void 0, !1, {}, this), " Fill a sink or basin with cool water (never hot). Add a pea-sized amount of mild gentle soap or wool wash."] }, void 0, !0, {}, this),
                  t.jsxDEV("p", { children: ["🖐️ ", t.jsxDEV("strong", { children: "Submerge & Swirl:" }, void 0, !1, {}, this), " Gently submerge your crochet bag. Swish gently for 1-2 minutes. Avoid rough scrubbing, wringing, or twisting which can warp stitch tension."] }, void 0, !0, {}, this),
                  t.jsxDEV("p", { children: ["🚫 ", t.jsxDEV("strong", { children: "No Bleach or Harsh Chemicals:" }, void 0, !1, {}, this), " Never use bleach or fabric softener, as they break down cotton and wool fiber bonds."] }, void 0, !0, {}, this)
                ]
              }, void 0, !0, {}, this)
            ]
          }, void 0, !0, {}, this),
          t.jsxDEV("div", {
            className: "space-y-4",
            children: [
              t.jsxDEV("h2", { className: "text-sm font-bold text-stone-900 uppercase tracking-wider flex items-center gap-2", children: ["🌬️ Drying & Reshaping"] }, void 0, !0, {}, this),
              t.jsxDEV("div", {
                className: "bg-amber-50/50 rounded-2xl p-4 border border-amber-200/70 space-y-2.5 text-xs text-stone-700",
                children: [
                  t.jsxDEV("p", { children: ["🧖‍♀️ ", t.jsxDEV("strong", { children: "Towel Press:" }, void 0, !1, {}, this), " Lay the bag flat on a clean dry towel. Roll up the towel like a burrito and press gently to absorb excess moisture."] }, void 0, !0, {}, this),
                  t.jsxDEV("p", { children: ["📐 ", t.jsxDEV("strong", { children: "Block & Reshape:" }, void 0, !1, {}, this), " Unroll and manually smooth out stitches, straps, and base into its intended silhouette."] }, void 0, !0, {}, this),
                  t.jsxDEV("p", { children: ["☀️ ", t.jsxDEV("strong", { children: "Air Dry Flat:" }, void 0, !1, {}, this), " Lay flat in an airy, shaded area. Never hang while wet (water weight will stretch straps). Never tumble dry."] }, void 0, !0, {}, this)
                ]
              }, void 0, !0, {}, this)
            ]
          }, void 0, !0, {}, this),
          t.jsxDEV("div", {
            className: "space-y-4",
            children: [
              t.jsxDEV("h2", { className: "text-sm font-bold text-stone-900 uppercase tracking-wider flex items-center gap-2", children: ["👜 Long-Term Storage & Care"] }, void 0, !0, {}, this),
              t.jsxDEV("div", {
                className: "bg-stone-50 rounded-2xl p-4 border border-stone-200 space-y-2.5 text-xs text-stone-700",
                children: [
                  t.jsxDEV("p", { children: ["📦 ", t.jsxDEV("strong", { children: "Silhouette Preservation:" }, void 0, !1, {}, this), " Stuff lightly with acid-free tissue paper or a cotton dust cloth when not in use to keep its 3D form."] }, void 0, !0, {}, this),
                  t.jsxDEV("p", { children: ["🌿 ", t.jsxDEV("strong", { children: "Snag Repair:" }, void 0, !1, {}, this), " If a loop snags, never cut it! Use a small crochet hook or blunt needle to gently pull the loop to the inside of the bag."] }, void 0, !0, {}, this)
                ]
              }, void 0, !0, {}, this)
            ]
          }, void 0, !0, {}, this),
          t.jsxDEV("div", {
            className: "text-center pt-4 border-t border-stone-100 space-y-3",
            children: [
              t.jsxDEV("p", { className: "text-xs text-stone-500 font-medium", children: "Every Hook & Chain piece is handmade with attention to detail. Treat it gently and it will last for years." }, void 0, !1, {}, this),
              t.jsxDEV("button", {
                type: "button",
                onClick: onExit,
                className: "w-full py-3 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-sm cursor-pointer shadow-md transition-all",
                children: "Explore Hook & Chain Collections"
              }, void 0, !1, {}, this)
            ]
          }, void 0, !0, {}, this)
        ]
      }, void 0, !0, {}, this)
    ]
  }, void 0, !0, {}, this);
}
`;

// Insert componentsCode right before function DonationTicketModal
const insertTarget = 'function DonationTicketModal({ticket:n,onClose:e})';
if (!bundle.includes(insertTarget)) {
  console.error("DonationTicketModal target not found!");
  process.exit(1);
}
bundle = bundle.replace(insertTarget, componentsCode + '\n' + insertTarget);
console.log("✓ Injected QrSvgIcon, BagQRCodeModal, and DigitalCareGuidePage");

// 2. Add state and effect in function Pse
const pseStartTarget = 'function Pse(){const[n,e]=C.useState(()=>{if(typeof window<"u"){const k=window.location.hash;if(k.startsWith("#admin/")){const P=k.replace("#admin/","").trim();if(P)return P}}return"dashboard"}),';

const pseStartReplace = 'function Pse(){const[activeBagForQR,setActiveBagForQR]=C.useState(null),constCareBagInit=()=>{if(typeof window<"u"){const P=new URLSearchParams(window.location.search);if(P.get("mode")==="care")return{id:P.get("bagId")||"",name:P.get("name")||"Handcrafted Crochet Bag",colorway:P.get("color")||"Artisan Craft"}}return null},[careBagInfo,setCareBagInfo]=C.useState(constCareBagInit);C.useEffect(()=>{window.__openBagQR=k=>setActiveBagForQR(k);return()=>{window.__openBagQR=null}},[]);const[n,e]=C.useState(()=>{if(typeof window<"u"){const k=window.location.hash;if(k.startsWith("#admin/")){const P=k.replace("#admin/","").trim();if(P)return P}}return"dashboard"}),';

if (!bundle.includes(pseStartTarget)) {
  console.error("pseStartTarget not found!");
  process.exit(1);
}
bundle = bundle.replace(pseStartTarget, pseStartReplace);
console.log("✓ Added activeBagForQR, careBagInfo, and window.__openBagQR in Pse");

// 3. Render BagQRCodeModal and DigitalCareGuidePage in Pse
const pseModalTarget = 't.jsxDEV(WE,{isOpen:u,onClose:h,onSuccess:S,currentPin:a},void 0,!1,{fileName:"/app/applet/src/App.tsx",lineNumber:267,columnNumber:9},this)';

const pseModalReplace = pseModalTarget + ',careBagInfo&&C.createElement(DigitalCareGuidePage,{info:careBagInfo,onExit:()=>{setCareBagInfo(null);if(typeof window!=="undefined"&&window.history&&window.history.replaceState)window.history.replaceState(null,"","/");}}),activeBagForQR&&C.createElement(BagQRCodeModal,{bag:activeBagForQR,onClose:()=>setActiveBagForQR(null)})';

if (!bundle.includes(pseModalTarget)) {
  console.error("pseModalTarget not found!");
  process.exit(1);
}
bundle = bundle.replace(pseModalTarget, pseModalReplace);
console.log("✓ Injected BagQRCodeModal and DigitalCareGuidePage into Pse JSX render tree");

fs.writeFileSync('./assets/index-DvHwwmCa.js', bundle, 'utf8');
console.log("All QR features successfully injected!");
