const fs = require('fs');
let content = fs.readFileSync('src/utils/clutchVisuals.ts', 'utf8');

content = content.replace("  'Blue/Green': SAM_CLUTCH_PHOTO_HANDLE_BLUEGREEN,\n", "");
content = content.replace("  'Blue Green': SAM_CLUTCH_PHOTO_HANDLE_BLUEGREEN,\n", "");
content = content.replace("  'Red': SAM_CLUTCH_PHOTO_NO_HANDLE_RED,\n", "");
content = content.replace("  'Burgundy': SAM_CLUTCH_PHOTO_NO_HANDLE_RED,\n", "");

content = content.replace("  'Leopard': CHELSEA_PHOTO_LEOPARD,\n", "");
content = content.replace("  'Cheetah': CHELSEA_PHOTO_LEOPARD,\n", "");
content = content.replace("  'Cheetah': CHELSEA_PHOTO_LEOPARD,", ""); // just in case

fs.writeFileSync('src/utils/clutchVisuals.ts', content);
console.log('Cleaned up clutchVisuals.ts');
