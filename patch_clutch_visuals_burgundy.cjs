const fs = require('fs');
let content = fs.readFileSync('src/utils/clutchVisuals.ts', 'utf8');

content = content.replace("  'Red': SAM_CLUTCH_PHOTO_NO_HANDLE_RED,", "  'Red': SAM_CLUTCH_PHOTO_NO_HANDLE_RED,\n  'Burgundy': SAM_CLUTCH_PHOTO_NO_HANDLE_RED,");

fs.writeFileSync('src/utils/clutchVisuals.ts', content);
console.log('patched visuals');
