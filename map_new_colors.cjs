const fs = require('fs');
let content = fs.readFileSync('src/utils/clutchVisuals.ts', 'utf8');

content = content.replace("  'Sequin No Handle': SAM_CLUTCH_PHOTO_NO_HANDLE_SEQUINS_BEIGE,", "  'Sequin No Handle': SAM_CLUTCH_PHOTO_NO_HANDLE_SEQUINS_BEIGE,\n  'Blue/Green': SAM_CLUTCH_PHOTO_HANDLE_BLUEGREEN,\n  'Blue Green': SAM_CLUTCH_PHOTO_HANDLE_BLUEGREEN,\n  'Red': SAM_CLUTCH_PHOTO_NO_HANDLE_RED,");

content = content.replace("  'DOUBLE': CHELSEA_DOUBLE_PHOTO_BEIGE,", "  'DOUBLE': CHELSEA_DOUBLE_PHOTO_BEIGE,\n  'Leopard': CHELSEA_PHOTO_LEOPARD,");

fs.writeFileSync('src/utils/clutchVisuals.ts', content);
