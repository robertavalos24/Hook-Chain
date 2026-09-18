const fs = require('fs');
let code = fs.readFileSync('src/MarketsRegisterManager.tsx', 'utf8');

const target = `const parameters = {
        amount_money: {
          amount: Math.round(cartTotal * 100),
          currency_code: "USD"
        },
        callback_url: window.location.origin + window.location.pathname,
        client_id: squareConfig?.applicationId || "sq0idp-YOUR_APP_ID",
        version: "1.3",
        options: {`;

const replacement = `const receiptNotes = cart.map(item => \`\${item.quantity}x \${item.name}\`).join(", ");
      
      const parameters = {
        amount_money: {
          amount: Math.round(cartTotal * 100),
          currency_code: "USD"
        },
        notes: receiptNotes + (isDeposit ? " (Deposit)" : ""),
        callback_url: window.location.origin + window.location.pathname,
        client_id: squareConfig?.applicationId || "sq0idp-YOUR_APP_ID",
        version: "1.3",
        options: {`;

code = code.replace(target, replacement);
fs.writeFileSync('src/MarketsRegisterManager.tsx', code);
console.log("Patched notes into POS");
