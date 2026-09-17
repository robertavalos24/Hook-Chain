const fs = require('fs');
let code = fs.readFileSync('src/MarketsRegisterManager.tsx', 'utf8');

const target = "const priceRaw = b.retailPrice ?? b.price ?? b.salePrice ?? (b.unitCost ? b.unitCost + (b.retailSurcharge || 0) + (b.premiumSurcharge || 0) + (b.brandPremium || 0) : 0);";
const replacement = "const priceRaw = b.retailPrice ?? b.price ?? b.salePrice ?? (Number(b.retailSurcharge) > 0 ? Number(b.retailSurcharge) : Number(b.unitCost || 0));";

code = code.split(target).join(replacement);

fs.writeFileSync('src/MarketsRegisterManager.tsx', code);
console.log("Patched prices in MarketsRegisterManager");
