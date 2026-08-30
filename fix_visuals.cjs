const fs = require('fs');
let content = fs.readFileSync('src/utils/clutchVisuals.ts', 'utf8');

const miniExport = "export const CHELSEA_MINI_PHOTO_BEIGE = getBagPhotoUrl('chelsea-mini-beige') || '';";
const doubleExport = "export const CHELSEA_MINI_PHOTO_BEIGE = getBagPhotoUrl('chelsea-mini-beige') || '';\n// 2.5 CHELSEA DOUBLE (BEIGE) - Double Strand\nexport const CHELSEA_DOUBLE_PHOTO_BEIGE = getBagPhotoUrl('chelsea-double-beige') || '';";

content = content.replace(miniExport, doubleExport);

const miniAll = "  { id: 'chelsea-mini-beige', name: 'Chelsea MINI (Beige)', label: 'Chelsea MINI (Beige)', icon: '🛍️', url: CHELSEA_MINI_PHOTO_BEIGE, filename: 'Chelsea MINI_beige.jpg', category: 'Chelsea', desc: 'Petite mini knit bag with round handle & tassel' },";
const doubleAll = miniAll + "\n  { id: 'chelsea-double-beige', name: 'Chelsea Double (Beige)', label: 'Chelsea Double (Beige)', icon: '👜', url: CHELSEA_DOUBLE_PHOTO_BEIGE, filename: 'Chelsea Double_beige.jpg', category: 'Chelsea', desc: 'Oversized double-strand shoulder bag' },";

content = content.replace(miniAll, doubleAll);

const miniOption = "  'Chelsea MINI (Beige)': CHELSEA_MINI_PHOTO_BEIGE,\n  'Mini': CHELSEA_MINI_PHOTO_BEIGE,\n  'MINI': CHELSEA_MINI_PHOTO_BEIGE,\n};";
const doubleOption = "  'Chelsea MINI (Beige)': CHELSEA_MINI_PHOTO_BEIGE,\n  'Mini': CHELSEA_MINI_PHOTO_BEIGE,\n  'MINI': CHELSEA_MINI_PHOTO_BEIGE,\n  'Chelsea Double (Beige)': CHELSEA_DOUBLE_PHOTO_BEIGE,\n  'Double': CHELSEA_DOUBLE_PHOTO_BEIGE,\n  'DOUBLE': CHELSEA_DOUBLE_PHOTO_BEIGE,\n};";

content = content.replace(miniOption, doubleOption);

fs.writeFileSync('src/utils/clutchVisuals.ts', content);
console.log('Done visuals');
