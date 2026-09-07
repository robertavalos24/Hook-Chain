const fs = require("fs");
let js = fs.readFileSync("assets/index-DvHwwmCa.js", "utf8");

let startIdx = js.indexOf("function SquarePaymentModal(e){");
let endIdx = js.indexOf("function ", startIdx + 50);

if (startIdx === -1 || endIdx === -1) {
  console.log("Could not find SquarePaymentModal bounds.");
  process.exit(1);
}

let newModal = `function SquarePaymentModal(e){
  const [status, setStatus] = C.useState("waiting");
  if(!e.isOpen) return null;
  const title = e.items && e.items.length > 0 ? e.items.map(i => i.name + (i.quantity > 1 ? " (x" + i.quantity + ")" : "")).join(", ") : "Market Order";
  return t.jsxDEV("div", {
    className: "fixed inset-0 z-[100] flex items-center justify-center bg-stone-950/80 backdrop-blur-sm p-4",
    children: t.jsxDEV("div", {
      className: "bg-white rounded-3xl w-full max-w-sm p-6 shadow-2xl flex flex-col items-center text-center",
      children: [
        t.jsxDEV("div", { className: "w-16 h-16 bg-purple-100 text-purple-600 rounded-full flex items-center justify-center mb-4 text-2xl", children: "💳" }, void 0, !1, {}, this),
        t.jsxDEV("h3", { className: "text-xl font-bold text-stone-900 mb-2", children: "Square Online Payment" }, void 0, !1, {}, this),
        t.jsxDEV("p", { className: "text-stone-500 mb-6 text-sm", children: "Generate a Square payment link. You can open it in a new tab to let the customer Tap to Pay, or text it to them." }, void 0, !1, {}, this),
        t.jsxDEV("div", { className: "text-3xl font-mono font-bold text-stone-900 mb-8", children: "$" + Number(e.total).toFixed(2) }, void 0, !1, {}, this),
        t.jsxDEV("div", { className: "flex flex-col gap-3 w-full", children: [
          t.jsxDEV("button", {
            onClick: async () => {
              setStatus("processing");
              try {
                const res = await fetch("/api/square/create-checkout-link", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    items: [{ name: title, price: e.total, quantity: 1, image: "" }],
                    customerName: e.customerName || "In-Person Customer",
                    customerEmail: e.customerEmail || "",
                    successUrl: window.location.href,
                    cancelUrl: window.location.href
                  })
                });
                const data = await res.json();
                if (data.url) {
                  window.open(data.url, "_blank");
                  setStatus("waiting");
                } else {
                  alert("Failed to generate Square payment link. Make sure Square is connected in Settings.");
                  setStatus("waiting");
                }
              } catch (err) {
                console.error(err);
                alert("Error connecting to Square API.");
                setStatus("waiting");
              }
            },
            disabled: status !== "waiting" || e.isRecording,
            className: "w-full py-4 rounded-2xl bg-purple-600 text-white font-bold transition-all disabled:opacity-50",
            children: status === "waiting" ? "Open Square Checkout Link" : "Generating..."
          }, void 0, !1, {}, this),
          t.jsxDEV("button", {
            onClick: () => {
              e.onConfirm({ squareOrderId: "SQ_" + Date.now(), tenderType: "SQUARE_TAP" });
            },
            disabled: status !== "waiting",
            className: "w-full py-3 rounded-2xl bg-emerald-600 text-white font-bold transition-colors hover:bg-emerald-700",
            children: "Mark as Paid (Log Sale)"
          }, void 0, !1, {}, this),
          t.jsxDEV("button", {
            onClick: e.onClose,
            disabled: status !== "waiting",
            className: "w-full py-3 rounded-2xl bg-stone-100 text-stone-600 font-bold transition-colors hover:bg-stone-200",
            children: "Cancel"
          }, void 0, !1, {}, this)
        ] }, void 0, !1, {}, this)
      ]
    }, void 0, !1, {}, this)
  }, void 0, !1, {}, this);
}
`;

js = js.slice(0, startIdx) + newModal + js.slice(endIdx);
fs.writeFileSync("assets/index-DvHwwmCa.js", js);
console.log("Successfully replaced SquarePaymentModal!");
