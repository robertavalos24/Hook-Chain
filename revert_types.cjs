const fs = require('fs');
let content = fs.readFileSync('src/types.ts', 'utf8');

content = content.replace(
  'imageUrl?: string;\n  colorHex?: string; // Hex color for yarn swatches',
  'imageUrl?: string;'
);

fs.writeFileSync('src/types.ts', content);
