const fs = require('fs');
let txt = fs.readFileSync('src/MarketsRegisterManager.tsx', 'utf8');

// 1. Remove all tender buttons except Square. Actually, we'll just hardcode tenderType = "CARD" and remove the buttons.
txt = txt.replace(/const \[tenderType, setTenderType\] = useState<"CARD" \| "CASH" \| "VENMO" \| "ZELLE">("CARD");/, 'const [tenderType, setTenderType] = useState<"CARD">("CARD");');

// 2. In handleRingUp, replace the manual Square fetch with App Switch if running on a mobile device, or keep checkout-link.
// We'll enforce Square and remove offline condition for tenderType since it's always CARD.
const handleRingUpReplacement = `  const handleRingUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    setIsProcessing(true);
    
    // Attempt App Switch for POS environments
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const isAndroid = /android/i.test(navigator.userAgent);
    
    if (isIOS || isAndroid) {
      const parameters = {
        amount_money: {
          amount: Math.round(cartTotal * 100),
          currency_code: "USD"
        },
        callback_url: window.location.href,
        client_id: "sq0idp-YOUR_APP_ID", // Replace with real application ID
        version: "1.3",
        notes: "Market Sale: " + cart.map(c => c.quantity + "x " + c.item.name).join(", "),
        options: {
          supported_tender_types: ["CREDIT_CARD", "SQUARE_GIFT_CARD", "CARD_ON_FILE"]
        }
      };
      window.location.href = "square-commerce-v1://payment/create?data=" + encodeURIComponent(JSON.stringify(parameters));
      // Reset after redirect attempt
      setTimeout(() => setIsProcessing(false), 2000);
      return;
    }

    // Fallback for Web POS (Terminal API / Online Checkout)
    try {
      const res = await fetch("/api/square/create-checkout-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: cart.map(c => ({
            id: c.item.id,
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
        window.location.href = data.url;
        return;
      } else {
        throw new Error(data.error || "Failed to generate checkout link.");
      }
    } catch (err: any) {
      console.error(err);
      setIsProcessing(false);
      showToast("❌ Gateway Error: " + (err.message || "Failed to connect to Square."));
      return;
    }
  };`;

txt = txt.replace(/const handleRingUp = async \(e: React\.FormEvent\) => \{[\s\S]*?await finalizeSale\(\);\n  \};/, handleRingUpReplacement);

// Remove Payment Tender block completely
txt = txt.replace(/\{\/\* Payment Tender \*\/\}(.|\n)*?<\/div>\n\s*<\/div>/, '{/* Payment Tender Removed - Strict Square POS */}');

fs.writeFileSync('src/MarketsRegisterManager.tsx', txt);
