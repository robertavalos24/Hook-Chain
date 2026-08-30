const fs = require('fs');
let content = fs.readFileSync('src/utils/clutchVisuals.ts', 'utf8');

content = content.replace("'Leopard': CHELSEA_PHOTO_LEOPARD,", "'Leopard': CHELSEA_PHOTO_LEOPARD,\n  'Cheetah': CHELSEA_PHOTO_LEOPARD,");

fs.writeFileSync('src/utils/clutchVisuals.ts', content);
