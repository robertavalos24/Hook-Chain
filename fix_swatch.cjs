const fs = require('fs');
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

// Replace swatch with activeColorSwatch in the main bag preview onError handlers
// The main previews are at lines ~899 and ~1911, and also maybe others.

// Find all instances of:
// e.currentTarget.parentElement.style.background = swatch.isPattern ? swatch.bg : swatch.bg;
// if (swatch.isPattern) e.currentTarget.parentElement.style.backgroundSize = 'cover';

// We need to differentiate the ones in the main preview vs the grid.
// In the main preview, it's inside <img src={activeDisplayPhoto} /> 
// Wait, the activeDisplayPhoto is the bag, NOT the yarn. If the bag fails to load, we don't apply the swatch to it.
// Wait! I added onError to ALL imgs!
// Let's revert my blind replace and do it properly.

