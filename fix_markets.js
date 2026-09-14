import fs from 'fs';
let content = fs.readFileSync('src/MarketsRegisterManager.tsx', 'utf8');

// Fix the typo
content = content.replace(
  /if \(tenderType ===const \[tenderType, setTenderType\] = useState<"CASH" \| "CARD" \| "SQUARE_TAP" \| "STRIPE">("SQUARE_TAP");/,
  `if ((tenderType === "CARD" || tenderType === "STRIPE") && navigator.onLine) {`
);

fs.writeFileSync('src/MarketsRegisterManager.tsx', content);
