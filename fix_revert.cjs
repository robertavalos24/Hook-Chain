const fs = require('fs');
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

code = code.replace(/onError=\{\(e\) => \{\s*handleImageErrorFallback\(e\);\s*if \(e\.currentTarget\.style\.display === 'none'\) \{\s*e\.currentTarget\.parentElement\.style\.background = swatch\.isPattern \? swatch\.bg : swatch\.bg;\s*if \(swatch\.isPattern\) e\.currentTarget\.parentElement\.style\.backgroundSize = 'cover';\s*\}\s*\}\}/g, "onError={handleImageErrorFallback}");

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code);
console.log("Reverted onError.");
