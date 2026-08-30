const fs = require('fs');
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

code = code.replace(
  /onError=\{handleImageErrorFallback\}/g,
  `onError={(e) => {
                                      handleImageErrorFallback(e);
                                      if (e.currentTarget.style.display === 'none') {
                                        e.currentTarget.parentElement.style.background = swatch.isPattern ? swatch.bg : swatch.bg;
                                        if (swatch.isPattern) e.currentTarget.parentElement.style.backgroundSize = 'cover';
                                      }
                                    }}`
);

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code);
console.log("Patched onError fallbacks.");
