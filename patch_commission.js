import fs from 'fs';

let content = fs.readFileSync('src/CommissionBuilderModal.tsx', 'utf8');

// 1. Add state for selectedGateway
content = content.replace(
  /const \[payFull, setPayFull\] = useState\(false\);/,
  `const [payFull, setPayFull] = useState(false);
  const [selectedGateway, setSelectedGateway] = useState<"square" | "stripe">("square");`
);

// 2. Modify the handleCreateOrder to actually fetch the checkout link
const oldHandleCreateOrder = `    try {
      // Save locally or to server
      if (typeof window !== "undefined") {
        const stored = localStorage.getItem("hc_orders");
        const orders = stored ? JSON.parse(stored) : [];
        orders.unshift(commissionOrder);
        localStorage.setItem("hc_orders", JSON.stringify(orders));
        // Also trigger sync
        try {
          await fetch("/api/db/sync", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              collection: isHookAndChainDomain ? "orders" : "test_orders",
              id: commissionOrder.id,
              data: commissionOrder
            })
          });
        } catch {}
      }
      setOrderComplete(commissionOrder);
      if (onSuccess) onSuccess(commissionOrder);
    } catch (err) {
      console.error("Failed to submit custom commission:", err);
    } finally {
      setIsSubmitting(false);
    }`;

const newHandleCreateOrder = `    try {
      const endpoint = selectedGateway === "stripe" ? "/api/create-checkout-session" : "/api/square/create-checkout-link";
      const payload = selectedGateway === "stripe" ? {
        items: [{
          name: commissionOrder.variation,
          price: amountToCharge,
          quantity: 1
        }],
        customerName: commissionOrder.customerName,
        customerEmail: commissionOrder.customerEmail,
        paymentMethod: "klarna",
        successUrl: window.location.origin + "/#order=" + commissionOrder.id,
        cancelUrl: window.location.href
      } : {
        items: [{
          name: commissionOrder.variation,
          price: amountToCharge,
          quantity: 1
        }],
        successUrl: window.location.origin + "/#order=" + commissionOrder.id,
        cancelUrl: window.location.href
      };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      
      const data = await res.json();
      
      if (data.url) {
        // Only save to local storage as pending so we can track it
        if (typeof window !== "undefined") {
          const stored = localStorage.getItem("hc_orders");
          const orders = stored ? JSON.parse(stored) : [];
          orders.unshift({ ...commissionOrder, status: "Pending Payment", checkoutUrl: data.url });
          localStorage.setItem("hc_orders", JSON.stringify(orders));
        }
        
        window.location.href = data.url;
        return;
      } else {
        alert("Payment gateway error: " + (data.error || data.message || "Unknown error"));
      }

    } catch (err) {
      console.error("Failed to submit custom commission:", err);
      alert("Network error communicating with payment gateway.");
    } finally {
      setIsSubmitting(false);
    }`;

content = content.replace(oldHandleCreateOrder, newHandleCreateOrder);

// 3. Add the gateway toggle UI
const oldPaymentTermsUI = `                      {/* Payment Option Toggle */}
                      <div className="pt-2 border-t border-stone-200">
                        <label className="block text-xs font-bold text-stone-700 uppercase mb-2">Payment Terms</label>`;

const newPaymentTermsUI = `                      {/* Payment Gateway Toggle */}
                      <div className="pt-2 border-t border-stone-200">
                        <label className="block text-xs font-bold text-stone-700 uppercase mb-2">Select Payment Gateway</label>
                        <div className="grid grid-cols-2 gap-3 mb-4">
                          <button
                            type="button"
                            onClick={() => setSelectedGateway("square")}
                            className={\`p-3 rounded-xl border text-left cursor-pointer transition-all \${
                              selectedGateway === "square"
                                ? "border-amber-500 bg-amber-50 ring-1 ring-amber-500"
                                : "border-stone-200 bg-white"
                            }\`}
                          >
                            <div className="text-xs font-extrabold text-stone-900 flex items-center gap-2">
                              <span>Square</span>
                            </div>
                            <div className="text-[10px] text-stone-500 mt-1">Apple Pay, Google Pay, Cards</div>
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedGateway("stripe")}
                            className={\`p-3 rounded-xl border text-left cursor-pointer transition-all \${
                              selectedGateway === "stripe"
                                ? "border-[#ffb3c7] bg-[#fff0f3] ring-1 ring-[#ffb3c7]"
                                : "border-stone-200 bg-white"
                            }\`}
                          >
                            <div className="text-xs font-extrabold text-stone-900 flex items-center gap-2">
                              <span>Stripe / Klarna</span>
                            </div>
                            <div className="text-[10px] text-stone-500 mt-1">Pay-in-4 Installments & Cards</div>
                          </button>
                        </div>
                        <label className="block text-xs font-bold text-stone-700 uppercase mb-2">Payment Terms</label>`;

content = content.replace(oldPaymentTermsUI, newPaymentTermsUI);

fs.writeFileSync('src/CommissionBuilderModal.tsx', content);
