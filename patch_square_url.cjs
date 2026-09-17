const fs = require('fs');
let code = fs.readFileSync('src/MarketsRegisterManager.tsx', 'utf8');

const regexPayload = /const parameters = \{\s*amount_money[\s\S]*?options:\s*\{\s*supported_tender_types: \["CREDIT_CARD", "CASH", "OTHER", "SQUARE_GIFT_CARD", "CARD_ON_FILE"\]\s*\}\s*\};/;

const replacementPayload = `const parameters = {
        amount_money: {
          amount: Math.round(cartTotal * 100),
          currency_code: "USD"
        },
        callback_url: window.location.origin + window.location.pathname,
        client_id: squareConfig?.applicationId || "sq0idp-YOUR_APP_ID",
        version: "1.3",
        options: {
          supported_tender_types: ["CREDIT_CARD", "CASH", "OTHER", "SQUARE_GIFT_CARD", "CARD_ON_FILE"]
        }
      };`;

code = code.replace(regexPayload, replacementPayload);
fs.writeFileSync('src/MarketsRegisterManager.tsx', code);
console.log("Patched Square URL payload");
