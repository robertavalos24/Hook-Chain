const fs = require('fs');
let code = fs.readFileSync('src/MarketsRegisterManager.tsx', 'utf8');

const regex = /supported_tender_types:\s*\["CREDIT_CARD", "SQUARE_GIFT_CARD", "CARD_ON_FILE"\]/;
const replacement = `supported_tender_types: ["CREDIT_CARD", "CASH", "OTHER", "SQUARE_GIFT_CARD", "CARD_ON_FILE"]`;

code = code.replace(regex, replacement);
fs.writeFileSync('src/MarketsRegisterManager.tsx', code);
console.log("Patched Square tender types");
