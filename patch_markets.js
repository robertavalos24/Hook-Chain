import fs from 'fs';
let content = fs.readFileSync('src/MarketsRegisterManager.tsx', 'utf8');

content = content.replace(
  /const \[tenderType, setTenderType\] = useState<"CASH" | "CARD" | "SQUARE_TAP">("SQUARE_TAP");/,
  `const [tenderType, setTenderType] = useState<"CASH" | "CARD" | "SQUARE_TAP" | "STRIPE">("SQUARE_TAP");`
);

const oldHandleRingUp = `    if (tenderType === "CARD" && navigator.onLine) {
      setIsProcessing(true);
      try {
        const res = await fetch("/api/square/create-checkout-link", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            items: cart.map(c => ({
              name: c.item.name,
              price: c.item.retailPrice,
              quantity: c.quantity
            })),
            successUrl: window.location.href,
            cancelUrl: window.location.href
          })
        });
        const data = await res.json();
        if (data.url) {
          setPaymentLinkUrl(data.url);
          setPaymentLinkQr(data.qrCode);
          setIsPaymentModalOpen(true);
          setIsProcessing(false);
          return;
        }
      } catch (err) {
        console.error("Square checkout failed", err);
      }
      setIsProcessing(false);
    }`;

const newHandleRingUp = `    if ((tenderType === "CARD" || tenderType === "STRIPE") && navigator.onLine) {
      setIsProcessing(true);
      try {
        const endpoint = tenderType === "STRIPE" ? "/api/create-checkout-session" : "/api/square/create-checkout-link";
        const payload = tenderType === "STRIPE" ? {
            items: cart.map(c => ({
              name: c.item.name,
              price: c.item.retailPrice,
              quantity: c.quantity
            })),
            paymentMethod: "klarna",
            successUrl: window.location.href,
            cancelUrl: window.location.href
          } : {
            items: cart.map(c => ({
              name: c.item.name,
              price: c.item.retailPrice,
              quantity: c.quantity
            })),
            successUrl: window.location.href,
            cancelUrl: window.location.href
          };

        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (data.url) {
          setPaymentLinkUrl(data.url);
          setPaymentLinkQr(data.qrCode);
          setIsPaymentModalOpen(true);
          setIsProcessing(false);
          return;
        }
      } catch (err) {
        console.error("Payment checkout failed", err);
      }
      setIsProcessing(false);
    }`;

content = content.replace(oldHandleRingUp, newHandleRingUp);

const oldTenderButtons = `<button
                    onClick={() => setTenderType("CARD")}
                    className={\`p-3 rounded-xl border flex flex-col items-center justify-center gap-2 transition-all \${
                      tenderType === "CARD" ? "border-[#006aff] bg-[#f0f7ff] text-[#006aff] ring-1 ring-[#006aff]" : "border-stone-200 bg-white text-stone-500 hover:border-stone-300"
                    }\`}
                  >
                    <span className="text-xl">📱</span>
                    <span className="text-xs font-bold">Pay Link</span>
                  </button>`;

const newTenderButtons = `<button
                    onClick={() => setTenderType("CARD")}
                    className={\`p-3 rounded-xl border flex flex-col items-center justify-center gap-2 transition-all \${
                      tenderType === "CARD" ? "border-[#006aff] bg-[#f0f7ff] text-[#006aff] ring-1 ring-[#006aff]" : "border-stone-200 bg-white text-stone-500 hover:border-stone-300"
                    }\`}
                  >
                    <span className="text-xl">📱</span>
                    <span className="text-[10px] font-bold">Square Link</span>
                  </button>
                  <button
                    onClick={() => setTenderType("STRIPE")}
                    className={\`p-3 rounded-xl border flex flex-col items-center justify-center gap-2 transition-all \${
                      tenderType === "STRIPE" ? "border-[#ffb3c7] bg-[#fff0f3] text-[#ffb3c7] ring-1 ring-[#ffb3c7]" : "border-stone-200 bg-white text-stone-500 hover:border-stone-300"
                    }\`}
                  >
                    <span className="text-xl">💖</span>
                    <span className="text-[10px] font-bold">Stripe/Klarna</span>
                  </button>`;

content = content.replace(oldTenderButtons, newTenderButtons);

// Make the grid 4 columns instead of 3
content = content.replace(/className="grid grid-cols-3 gap-3 mb-6"/, 'className="grid grid-cols-4 gap-2 mb-6"');

fs.writeFileSync('src/MarketsRegisterManager.tsx', content);
